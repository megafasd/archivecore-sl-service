import { Injectable } from '@nestjs/common';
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
import { conflict, invalid, notFound } from 'src/app/common/errors/rpc-errors';
import { IChunkRepository } from '../interfaces/chunk-repository.interface';
import { IChunkService } from '../interfaces/chunk-service.interface';

const DEFAULT_TOP_K = 8;

/** Requests arrive validated: the controller turns them into DTOs first. */
@Injectable()
export class ChunkService extends IChunkService {
  /** Must match the vector(N) column and the embedding model. */
  private readonly dim = Number(process.env.EMBED_DIM ?? 1024);

  constructor(private readonly chunkRepository: IChunkRepository) {
    super();
  }

  async CreateChunks(
    payload: CreateChunksRequest,
  ): Promise<CreateChunksResponse> {
    const chunks = payload.chunks ?? [];
    for (const c of chunks) this.assertDim(c.embedding);
    return {
      count: await this.chunkRepository.CreateChunks(
        payload.documentId,
        chunks,
      ),
    };
  }

  async GetChunk(payload: GetChunkRequest): Promise<ChunkResponse> {
    const chunk = await this.chunkRepository.GetChunk(payload.id);
    if (!chunk) throw notFound('chunk', payload.id);
    return { chunk };
  }

  async ListChunks(query: ListChunksRequest): Promise<ListChunksResponse> {
    const { count, items } = await this.chunkRepository.ListChunks(
      query.documentId,
      query,
    );
    return { count, items, page: query.page, limit: query.limit };
  }

  async SearchChunks(
    query: SearchChunksRequest,
  ): Promise<SearchChunksResponse> {
    this.assertDim(query.embedding);
    const hits = await this.chunkRepository.SearchChunks({
      embedding: query.embedding,
      queryText: query.queryText ?? '',
      conversationId: query.conversationId || null,
      topK: query.topK || DEFAULT_TOP_K,
      documentIds: query.documentIds ?? [],
    });
    return { hits };
  }

  async UpdateChunk(payload: UpdateChunkRequest): Promise<ChunkResponse> {
    this.assertDim(payload.embedding);
    const result = await this.chunkRepository.UpdateChunk(
      payload.id,
      payload.content,
      payload.tokenCount ?? 0,
      payload.embedding,
      payload.expectedContent ?? '',
    );
    if (result.conflict)
      throw conflict(`chunk ${payload.id} changed since it was read`);
    if (!result.chunk) throw notFound('chunk', payload.id);
    return { chunk: result.chunk };
  }

  async CreateChunkOverride(
    payload: CreateChunkOverrideRequest,
  ): Promise<ChunkOverrideResponse> {
    const result = await this.chunkRepository.CreateOverride(
      payload.chunkId,
      payload.conversationId,
      payload.before,
      payload.after ?? '',
    );
    if (result.conflict)
      throw conflict(`This wording is not in chunk ${payload.chunkId}.`);
    if (!result.override) throw notFound('chunk', payload.chunkId);
    return { override: result.override };
  }

  async ListChunkOverrides(
    query: ListChunkOverridesRequest,
  ): Promise<ListChunkOverridesResponse> {
    return {
      items: await this.chunkRepository.ListOverrides(
        query.conversationId,
        query.chunkIds ?? [],
      ),
    };
  }

  async DeleteChunkOverride(
    payload: DeleteChunkOverrideRequest,
  ): Promise<DeleteChunkOverrideResponse> {
    const success = await this.chunkRepository.DeleteOverride(
      payload.id,
      payload.conversationId,
    );
    if (!success) throw notFound('chunk override', payload.id);
    return { success };
  }

  DeleteOverridesByConversation(conversationId: string): Promise<number> {
    return this.chunkRepository.DeleteOverridesByConversation(conversationId);
  }

  private assertDim(embedding: number[] = []): void {
    if (embedding.length !== this.dim) {
      throw invalid(
        `embedding has ${embedding.length} dimensions, expected ${this.dim}`,
      );
    }
  }
}
