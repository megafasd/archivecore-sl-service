import {
  Chunk,
  ChunkInput,
  ChunkOverride,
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

/** What UpdateChunk did: the updated chunk, or why there is none. */
export interface UpdateChunkResult {
  chunk: Chunk | null;
  /** The chunk exists but its content was no longer the expected one. */
  conflict: boolean;
}

export interface CreateOverrideResult {
  override: ChunkOverride | null;
  /** The chunk exists but `before` does not occur in its content. */
  conflict: boolean;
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

  /**
   * With `expectedContent`, updates only while the content is still exactly
   * that (compare-and-set). `chunk` is null when nothing was updated.
   */
  abstract UpdateChunk(
    id: string,
    content: string,
    tokenCount: number,
    embedding: number[],
    expectedContent?: string,
  ): Promise<UpdateChunkResult>;

  /**
   * Stores the override only while `before` occurs in the chunk as stored
   * (checked in the same statement). `override` is null when nothing was stored.
   */
  abstract CreateOverride(
    chunkId: string,
    conversationId: string,
    before: string,
    after: string,
  ): Promise<CreateOverrideResult>;

  /** Oldest first; empty `chunkIds` lists every override of the conversation. */
  abstract ListOverrides(
    conversationId: string,
    chunkIds: string[],
  ): Promise<ChunkOverride[]>;

  /** False when the conversation has no such override. */
  abstract DeleteOverride(id: string, conversationId: string): Promise<boolean>;

  /** Returns how many were removed. */
  abstract DeleteOverridesByConversation(
    conversationId: string,
  ): Promise<number>;
}
