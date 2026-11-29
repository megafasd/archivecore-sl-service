import {
  ChunkResponse,
  CreateChunksRequest,
  CreateChunksResponse,
  GetChunkRequest,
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
}
