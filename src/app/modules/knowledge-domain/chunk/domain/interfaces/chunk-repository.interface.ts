import {
  Chunk,
  ChunkInput,
  SearchHit,
} from 'src/app/common-proto/messages/domain_knowledge/chunk/chunk_entities';
import { PageQueryDto } from 'src/app/common/dtos/page-query.dto';

export interface ChunkSearchParams {
  embedding: number[];
  queryText: string;
  /** Null: library documents only. */
  conversationId: string | null;
  topK: number;
  /** Restrict the search to these documents; empty searches everything in scope. */
  documentIds: string[];
}

export abstract class IChunkRepository {
  /** Replaces the document's chunks; returns how many were stored. */
  abstract CreateChunks(
    documentId: string,
    chunks: ChunkInput[],
  ): Promise<number>;

  /** Null when it does not exist. */
  abstract GetChunk(id: string): Promise<Chunk | null>;

  /** In chunk_index order. */
  abstract ListChunks(
    documentId: string,
    page: PageQueryDto,
  ): Promise<{ count: number; items: Chunk[] }>;

  abstract SearchChunks(params: ChunkSearchParams): Promise<SearchHit[]>;

  /** Null when it does not exist. */
  abstract UpdateChunk(
    id: string,
    content: string,
    tokenCount: number,
    embedding: number[],
  ): Promise<Chunk | null>;
}
