import {
  ChunkOverrideResponse,
  ChunkResponse,
  CreateChunkOverrideRequest,
  CreateChunksRequest,
  CreateChunksResponse,
  DeleteChunkOverrideRequest,
  DeleteChunkOverrideResponse,
  GetChunkRequest,
  ListChunkOverridesRequest,
  ListChunkOverridesResponse,
  ListChunksRequest,
  ListChunksResponse,
  SearchChunksRequest,
  SearchChunksResponse,
  UpdateChunkRequest,
} from 'src/app/common-proto/messages/domain_knowledge/chunk/chunk_service';

export abstract class IChunkService {
  abstract CreateChunks(
    payload: CreateChunksRequest,
  ): Promise<CreateChunksResponse>;

  abstract GetChunk(payload: GetChunkRequest): Promise<ChunkResponse>;

  abstract ListChunks(query: ListChunksRequest): Promise<ListChunksResponse>;

  abstract SearchChunks(
    query: SearchChunksRequest,
  ): Promise<SearchChunksResponse>;

  abstract UpdateChunk(payload: UpdateChunkRequest): Promise<ChunkResponse>;

  abstract CreateChunkOverride(
    payload: CreateChunkOverrideRequest,
  ): Promise<ChunkOverrideResponse>;

  abstract ListChunkOverrides(
    query: ListChunkOverridesRequest,
  ): Promise<ListChunkOverridesResponse>;

  abstract DeleteChunkOverride(
    payload: DeleteChunkOverrideRequest,
  ): Promise<DeleteChunkOverrideResponse>;

  /** The conversation is gone: its overrides go with it. */
  abstract DeleteOverridesByConversation(
    conversationId: string,
  ): Promise<number>;
}
