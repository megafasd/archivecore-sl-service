import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { status } from '@grpc/grpc-js';
import { RpcException } from '@nestjs/microservices';
import { reciprocalRankFusion } from '@app/search';
import { Chunk, ChunkInput, SearchHit } from '@app/contracts/knowledge';
import { PrismaService } from './prisma.service';

const PREVIEW_VALUES = 8;
const MAX_TOP_K = 50;

/** Columns selected for every chunk returned over gRPC. */
const CHUNK_COLUMNS = `
  c.id, c.document_id, c.chunk_index, c.content, c.token_count,
  c.start_ms, c.end_ms, c.frame_path, c.edited,
  vector_dims(c.embedding) AS embedding_dim,
  (c.embedding::real[])[1:${PREVIEW_VALUES}] AS embedding_preview`;

/**
 * Which documents a search may see: ready library docs, plus this conversation's
 * attachments, optionally narrowed to given documents ($4, empty = all).
 */
const SEARCH_SCOPE = `
  d.status = 'ready'
  AND (d.scope = 'library' OR d.conversation_id = $2::uuid)
  AND (cardinality($4::uuid[]) = 0 OR d.id = ANY($4::uuid[]))`;

/** The subset of the Prisma client usable both inside and outside a transaction. */
type Db = Pick<PrismaService, '$queryRawUnsafe' | '$executeRawUnsafe'>;

interface ChunkRow {
  id: string;
  document_id: string;
  chunk_index: number;
  content: string;
  token_count: number;
  start_ms: bigint | null;
  end_ms: bigint | null;
  frame_path: string | null;
  edited: boolean;
  embedding_dim: number;
  embedding_preview: number[] | null;
}

interface HitRow extends ChunkRow {
  filename: string;
  modality: string;
  note: string;
  similarity: number;
}

export interface SearchParams {
  embedding: number[];
  queryText: string;
  conversationId: string;
  topK: number;
  /** Restrict the search to these documents; empty searches everything in scope. */
  documentIds?: string[];
}

/**
 * Chunk storage and hybrid search. Prisma has no pgvector type, so everything
 * touching `embedding` or `tsv` is parameterised raw SQL through the Prisma client.
 */
@Injectable()
export class ChunksRepository {
  private readonly dim: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.dim = Number(config.get('EMBED_DIM') ?? 1024);
  }

  async insertBatch(documentId: string, chunks: ChunkInput[]): Promise<number> {
    for (const c of chunks) this.assertDim(c.embedding);
    if (chunks.length === 0) return 0;

    await this.prisma.$transaction(
      async (tx) => {
        // Re-ingesting a document replaces its chunks.
        await tx.$executeRawUnsafe(
          `DELETE FROM chunks WHERE document_id = $1::uuid`,
          documentId,
        );
        for (const c of chunks) {
          await tx.$executeRawUnsafe(
            `INSERT INTO chunks
               (document_id, chunk_index, content, token_count, start_ms, end_ms, frame_path, embedding)
             VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, $8::vector)`,
            documentId,
            c.chunkIndex,
            c.content,
            c.tokenCount,
            c.startMs >= 0 ? c.startMs : null,
            c.endMs >= 0 ? c.endMs : null,
            c.framePath || null,
            toVectorLiteral(c.embedding),
          );
        }
      },
      // Long videos produce hundreds of chunks; the default 5 s is too short.
      { timeout: 120_000 },
    );
    return chunks.length;
  }

  async listByDocument(documentId: string): Promise<Chunk[]> {
    const rows = await this.prisma.$queryRawUnsafe<ChunkRow[]>(
      `SELECT ${CHUNK_COLUMNS} FROM chunks c
       WHERE c.document_id = $1::uuid ORDER BY c.chunk_index`,
      documentId,
    );
    return rows.map(toChunk);
  }

  async get(id: string): Promise<Chunk | null> {
    const rows = await this.prisma.$queryRawUnsafe<ChunkRow[]>(
      `SELECT ${CHUNK_COLUMNS} FROM chunks c WHERE c.id = $1::uuid`,
      id,
    );
    return rows[0] ? toChunk(rows[0]) : null;
  }

  /**
   * Replaces a chunk's text with the user's correction. The caller re-embeds
   * it; the generated tsvector updates itself, so full-text search finds the
   * corrected words at once. Returns null if the chunk does not exist.
   */
  async updateContent(
    id: string,
    content: string,
    tokenCount: number,
    embedding: number[],
  ): Promise<Chunk | null> {
    this.assertDim(embedding);
    const updated = await this.prisma.$executeRawUnsafe(
      `UPDATE chunks
         SET content = $2, token_count = $3, embedding = $4::vector, edited = true
       WHERE id = $1::uuid`,
      id,
      content,
      tokenCount,
      toVectorLiteral(embedding),
    );
    return updated ? this.get(id) : null;
  }

  /**
   * Hybrid search: a vector (cosine) candidate list and a full-text candidate
   * list, fused with Reciprocal Rank Fusion. Every hit carries its cosine
   * similarity so the caller can apply a relevance threshold.
   */
  async search(p: SearchParams): Promise<SearchHit[]> {
    this.assertDim(p.embedding);
    const topK = Math.min(Math.max(p.topK || 8, 1), MAX_TOP_K);
    const candidates = Math.max(topK * 4, 20);
    const vector = toVectorLiteral(p.embedding);
    const conversationId = p.conversationId || null;
    const documentIds = p.documentIds ?? [];

    return this.prisma.$transaction(async (tx) => {
      // SET LOCAL lasts for this transaction only. Let the HNSW scan keep going
      // when the scope filter removes rows (pgvector >= 0.8).
      await tx.$executeRawUnsafe(
        `SET LOCAL hnsw.iterative_scan = relaxed_order`,
      );
      await tx.$executeRawUnsafe(`SET LOCAL hnsw.ef_search = 100`);

      const vectorIds = await vectorCandidates(
        tx,
        vector,
        conversationId,
        candidates,
        documentIds,
      );
      const textIds = p.queryText.trim()
        ? await textCandidates(
            tx,
            p.queryText,
            conversationId,
            candidates,
            documentIds,
          )
        : [];

      const fused = reciprocalRankFusion([vectorIds, textIds]).slice(0, topK);
      if (fused.length === 0) return [];

      const rows = await tx.$queryRawUnsafe<HitRow[]>(
        `SELECT ${CHUNK_COLUMNS}, d.filename, d.modality, d.note,
                1 - (c.embedding <=> $1::vector) AS similarity
         FROM chunks c JOIN documents d ON d.id = c.document_id
         WHERE c.id = ANY($2::uuid[])`,
        vector,
        fused.map((f) => f.id),
      );
      const rowById = new Map(rows.map((r) => [r.id, r]));

      return fused.flatMap((f): SearchHit[] => {
        const row = rowById.get(f.id);
        if (!row) return [];
        return [
          {
            chunk: toChunk(row),
            filename: row.filename,
            modality: row.modality,
            similarity: Number(row.similarity),
            vectorRank: f.ranks[0],
            textRank: f.ranks[1],
            rrfScore: f.score,
            note: row.note,
          },
        ];
      });
    });
  }

  private assertDim(embedding: number[]): void {
    if (embedding.length !== this.dim) {
      throw new RpcException({
        code: status.INVALID_ARGUMENT,
        message: `embedding has ${embedding.length} dimensions, expected ${this.dim}`,
      });
    }
  }
}

async function vectorCandidates(
  db: Db,
  vector: string,
  conversationId: string | null,
  limit: number,
  documentIds: string[],
): Promise<string[]> {
  const rows = await db.$queryRawUnsafe<{ id: string }[]>(
    `SELECT c.id FROM chunks c JOIN documents d ON d.id = c.document_id
     WHERE ${SEARCH_SCOPE}
     ORDER BY c.embedding <=> $1::vector
     LIMIT $3`,
    vector,
    conversationId,
    limit,
    documentIds,
  );
  return rows.map((r) => r.id);
}

async function textCandidates(
  db: Db,
  queryText: string,
  conversationId: string | null,
  limit: number,
  documentIds: string[],
): Promise<string[]> {
  // plainto_tsquery ANDs every word, which rarely matches a full question.
  // OR the lexemes instead and let ts_rank_cd reward chunks that match more of them.
  const rows = await db.$queryRawUnsafe<{ id: string }[]>(
    `WITH q AS (
       SELECT NULLIF(replace(plainto_tsquery('english', $1)::text, '&', '|'), '')::tsquery AS query
     )
     SELECT c.id FROM chunks c JOIN documents d ON d.id = c.document_id, q
     WHERE q.query IS NOT NULL AND c.tsv @@ q.query AND ${SEARCH_SCOPE}
     ORDER BY ts_rank_cd(c.tsv, q.query) DESC
     LIMIT $3`,
    queryText,
    conversationId,
    limit,
    documentIds,
  );
  return rows.map((r) => r.id);
}

function toVectorLiteral(values: number[]): string {
  return `[${values.join(',')}]`;
}

function toChunk(r: ChunkRow): Chunk {
  return {
    id: r.id,
    documentId: r.document_id,
    chunkIndex: r.chunk_index,
    content: r.content,
    tokenCount: r.token_count,
    startMs: r.start_ms === null ? -1 : Number(r.start_ms),
    endMs: r.end_ms === null ? -1 : Number(r.end_ms),
    framePath: r.frame_path ?? '',
    edited: r.edited,
    embeddingDim: r.embedding_dim,
    embeddingPreview: (r.embedding_preview ?? []).map(Number),
  };
}
