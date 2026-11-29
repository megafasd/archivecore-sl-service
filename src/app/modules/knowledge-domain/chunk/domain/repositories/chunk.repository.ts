import { Injectable } from '@nestjs/common';
import {
  Chunk,
  ChunkInput,
  ChunkOverride,
  SearchHit,
} from 'src/app/common-proto/messages/domain_knowledge/chunk/chunk_entities';
import { PageQueryDto, skipOf } from 'src/app/common/dtos/page-query.dto';
import { PrismaService } from 'src/app/common/services/prisma.service';
import {
  ChunkSearchParams,
  IChunkRepository,
  CreateOverrideResult,
  UpdateChunkResult,
} from '../interfaces/chunk-repository.interface';
import { reciprocalRankFusion } from '../utils/rrf.util';

const PREVIEW_VALUES = 8;

/** Columns selected for every chunk returned over gRPC. */
const CHUNK_COLUMNS = `
  c.id, c.document_id, c.chunk_index, c.content, c.token_count,
  c.start_ms, c.end_ms, c.frame_path, c.edited, c.page,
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
  page: number | null;
  embedding_dim: number;
  embedding_preview: number[] | null;
}

interface HitRow extends ChunkRow {
  filename: string;
  modality: string;
  note: string;
  similarity: number;
}

/**
 * Chunk storage and hybrid search. Prisma has no pgvector type, so everything
 * touching `embedding` or `tsv` is parameterised raw SQL through the Prisma client.
 */
@Injectable()
export class ChunkRepository extends IChunkRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async CreateChunks(
    documentId: string,
    chunks: ChunkInput[],
  ): Promise<number> {
    if (chunks.length === 0) return 0;
    await this.prisma.$transaction(
      async (tx) => {
        // Re-ingesting a document replaces its chunks.
        await tx.$executeRawUnsafe(
          `DELETE FROM knowledge.chunk WHERE document_id = $1::uuid`,
          documentId,
        );
        for (const c of chunks) {
          await tx.$executeRawUnsafe(
            `INSERT INTO knowledge.chunk
               (document_id, chunk_index, content, token_count, start_ms, end_ms, frame_path, page, embedding)
             VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, $8, $9::vector)`,
            documentId,
            c.chunkIndex,
            c.content,
            c.tokenCount,
            c.startMs >= 0 ? c.startMs : null,
            c.endMs >= 0 ? c.endMs : null,
            c.framePath || null,
            c.page && c.page > 0 ? c.page : null,
            toVectorLiteral(c.embedding),
          );
        }
      },
      // Long videos produce hundreds of chunks; the default 5 s is too short.
      { timeout: 120_000 },
    );
    return chunks.length;
  }

  async GetChunk(id: string): Promise<Chunk | null> {
    const rows = await this.prisma.$queryRawUnsafe<ChunkRow[]>(
      `SELECT ${CHUNK_COLUMNS} FROM knowledge.chunk c WHERE c.id = $1::uuid`,
      id,
    );
    return rows[0] ? this.toEntity(rows[0]) : null;
  }

  async ListChunks(
    documentId: string,
    page: PageQueryDto,
  ): Promise<{ count: number; items: Chunk[] }> {
    const [count, rows] = await Promise.all([
      this.prisma.chunk.count({ where: { document_id: documentId } }),
      this.prisma.$queryRawUnsafe<ChunkRow[]>(
        `SELECT ${CHUNK_COLUMNS} FROM knowledge.chunk c
         WHERE c.document_id = $1::uuid ORDER BY c.chunk_index
         LIMIT $2 OFFSET $3`,
        documentId,
        page.limit,
        skipOf(page),
      ),
    ]);
    return { count, items: rows.map((r) => this.toEntity(r)) };
  }

  /**
   * Replaces a chunk's text with the user's correction. The caller re-embeds
   * it; the generated tsvector updates itself, so full-text search finds the
   * corrected words at once. With `expectedContent`, the update happens only
   * while the content is still exactly that (compare-and-set), so two
   * corrections cannot overwrite each other.
   */
  async UpdateChunk(
    id: string,
    content: string,
    tokenCount: number,
    embedding: number[],
    expectedContent = '',
  ): Promise<UpdateChunkResult> {
    const updated = await this.prisma.$executeRawUnsafe(
      `UPDATE knowledge.chunk
         SET content = $2, token_count = $3, embedding = $4::vector, edited = true
       WHERE id = $1::uuid AND ($5 = '' OR content = $5)`,
      id,
      content,
      tokenCount,
      toVectorLiteral(embedding),
      expectedContent,
    );
    if (updated) return { chunk: await this.GetChunk(id), conflict: false };
    // Nothing changed: either the chunk is gone or its content moved on.
    const exists = expectedContent ? await this.GetChunk(id) : null;
    return { chunk: null, conflict: !!exists };
  }

  async CreateOverride(
    chunkId: string,
    conversationId: string,
    before: string,
    after: string,
  ): Promise<CreateOverrideResult> {
    // An override is applied by exact replacement, so wording that is not in
    // the chunk would be stored but never change anything.
    const rows = await this.prisma.$queryRawUnsafe<OverrideRow[]>(
      `INSERT INTO knowledge.chunk_override (chunk_id, conversation_id, before, after)
       SELECT c.id, $2::uuid, $3, $4 FROM knowledge.chunk c
       WHERE c.id = $1::uuid AND strpos(c.content, $3) > 0
       RETURNING ${OVERRIDE_COLUMNS}`,
      chunkId,
      conversationId,
      before,
      after,
    );
    if (rows[0]) return { override: toOverride(rows[0]), conflict: false };
    // Nothing stored: either the chunk is gone or the wording is not in it.
    return { override: null, conflict: !!(await this.GetChunk(chunkId)) };
  }

  async ListOverrides(
    conversationId: string,
    chunkIds: string[],
  ): Promise<ChunkOverride[]> {
    const rows = await this.prisma.$queryRawUnsafe<OverrideRow[]>(
      `SELECT ${OVERRIDE_COLUMNS} FROM knowledge.chunk_override
       WHERE conversation_id = $1::uuid
         AND (cardinality($2::uuid[]) = 0 OR chunk_id = ANY($2::uuid[]))
       ORDER BY created_at`,
      conversationId,
      chunkIds,
    );
    return rows.map(toOverride);
  }

  async DeleteOverride(id: string, conversationId: string): Promise<boolean> {
    const deleted = await this.prisma.$executeRawUnsafe(
      `DELETE FROM knowledge.chunk_override WHERE id = $1::uuid AND conversation_id = $2::uuid`,
      id,
      conversationId,
    );
    return deleted > 0;
  }

  async DeleteOverridesByConversation(conversationId: string): Promise<number> {
    return this.prisma.$executeRawUnsafe(
      `DELETE FROM knowledge.chunk_override WHERE conversation_id = $1::uuid`,
      conversationId,
    );
  }

  /**
   * Hybrid search: a vector (cosine) candidate list and a full-text candidate
   * list, fused with Reciprocal Rank Fusion. Every hit carries its cosine
   * similarity so the caller can apply a relevance threshold.
   */
  async SearchChunks(p: ChunkSearchParams): Promise<SearchHit[]> {
    const candidates = Math.max(p.topK * 4, 20);
    const vector = toVectorLiteral(p.embedding);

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
        p.conversationId,
        candidates,
        p.documentIds,
      );
      const textIds = p.queryText.trim()
        ? await textCandidates(
            tx,
            p.queryText,
            p.conversationId,
            candidates,
            p.documentIds,
          )
        : [];

      const fused = reciprocalRankFusion([vectorIds, textIds]).slice(0, p.topK);
      if (fused.length === 0) return [];

      const rows = await tx.$queryRawUnsafe<HitRow[]>(
        `SELECT ${CHUNK_COLUMNS}, d.filename, d.modality, d.note,
                1 - (c.embedding <=> $1::vector) AS similarity
         FROM knowledge.chunk c JOIN knowledge.document d ON d.id = c.document_id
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
            chunk: this.toEntity(row),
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

  private toEntity(r: ChunkRow): Chunk {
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
      page: r.page ?? 0,
      embeddingDim: r.embedding_dim,
      embeddingPreview: (r.embedding_preview ?? []).map(Number),
    };
  }
}

async function vectorCandidates(
  db: Db,
  vector: string,
  conversationId: string | null,
  limit: number,
  documentIds: string[],
): Promise<string[]> {
  // With hnsw.iterative_scan = relaxed_order the index may return rows slightly
  // out of order; materialise them and sort by the exact distance (pgvector's
  // recommended pattern), since this order becomes the vector rank in RRF.
  const rows = await db.$queryRawUnsafe<{ id: string }[]>(
    `WITH nearest AS MATERIALIZED (
       SELECT c.id, c.embedding <=> $1::vector AS distance
       FROM knowledge.chunk c JOIN knowledge.document d ON d.id = c.document_id
       WHERE ${SEARCH_SCOPE}
       ORDER BY c.embedding <=> $1::vector
       LIMIT $3
     )
     SELECT id FROM nearest ORDER BY distance`,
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
  // Both configurations, as in the tsv column: stemmed English, and words as
  // written (names, codes, other languages). The as-written half skips English
  // stopwords: ts_rank_cd has no IDF, so "the" would otherwise rank chunks.
  const rows = await db.$queryRawUnsafe<{ id: string }[]>(
    `WITH words AS (
       SELECT DISTINCT w FROM regexp_split_to_table(lower($1), '[^[:alnum:]]+') AS w
       WHERE w <> '' AND to_tsvector('english', w) <> ''::tsvector
     ),
     q AS (
       SELECT NULLIF(
         concat_ws(' | ',
           NULLIF(replace(plainto_tsquery('english', $1)::text, '&', '|'), ''),
           (SELECT string_agg(quote_literal(w), ' | ') FROM words)),
         '')::tsquery AS query
     )
     SELECT c.id FROM knowledge.chunk c JOIN knowledge.document d ON d.id = c.document_id, q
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

const OVERRIDE_COLUMNS = `id, chunk_id, conversation_id, before, after, created_at`;

interface OverrideRow {
  id: string;
  chunk_id: string;
  conversation_id: string;
  before: string;
  after: string;
  created_at: Date;
}

function toOverride(r: OverrideRow): ChunkOverride {
  return {
    id: r.id,
    chunkId: r.chunk_id,
    conversationId: r.conversation_id,
    before: r.before,
    after: r.after,
    createdAt: r.created_at.toISOString(),
  };
}

function toVectorLiteral(values: number[]): string {
  return `[${values.join(',')}]`;
}
