import { Controller } from '@nestjs/common';
import { assertUuid, notFound } from '../common/rpc-errors';
import {
  Chunk,
  ChunkList,
  ChunkServiceController,
  ChunkServiceControllerMethods,
  IdRequest,
  InsertChunksReply,
  InsertChunksRequest,
  SearchReply,
  SearchRequest,
} from '../generated/rag';
import { ChunksRepository } from './chunks.repository';

@Controller()
@ChunkServiceControllerMethods()
export class ChunksController implements ChunkServiceController {
  constructor(private readonly chunks: ChunksRepository) {}

  async insertBatch(req: InsertChunksRequest): Promise<InsertChunksReply> {
    assertUuid(req.documentId, 'document_id');
    return {
      inserted: await this.chunks.insertBatch(req.documentId, req.chunks ?? []),
    };
  }

  async listByDocument(req: IdRequest): Promise<ChunkList> {
    assertUuid(req.id);
    return { chunks: await this.chunks.listByDocument(req.id) };
  }

  async get(req: IdRequest): Promise<Chunk> {
    assertUuid(req.id);
    const chunk = await this.chunks.get(req.id);
    if (!chunk) throw notFound('chunk', req.id);
    return chunk;
  }

  async search(req: SearchRequest): Promise<SearchReply> {
    if (req.conversationId) assertUuid(req.conversationId, 'conversation_id');
    const hits = await this.chunks.search({
      embedding: req.embedding ?? [],
      queryText: req.queryText ?? '',
      conversationId: req.conversationId ?? '',
      topK: req.topK ?? 0,
    });
    return { hits };
  }
}
