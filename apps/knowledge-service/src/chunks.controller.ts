import { Controller } from '@nestjs/common';
import { assertUuid, invalid, notFound } from '@app/common';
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
  UpdateChunkRequest,
} from '@app/contracts/knowledge';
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
    const documentIds = req.documentIds ?? [];
    for (const id of documentIds) assertUuid(id, 'document_ids');
    const hits = await this.chunks.search({
      embedding: req.embedding ?? [],
      queryText: req.queryText ?? '',
      conversationId: req.conversationId ?? '',
      topK: req.topK ?? 0,
      documentIds,
    });
    return { hits };
  }

  async updateContent(req: UpdateChunkRequest): Promise<Chunk> {
    assertUuid(req.id);
    const content = (req.content ?? '').trim();
    if (!content) throw invalid('content must not be empty');
    const chunk = await this.chunks.updateContent(
      req.id,
      content,
      req.tokenCount ?? 0,
      req.embedding ?? [],
    );
    if (!chunk) throw notFound('chunk', req.id);
    return chunk;
  }
}
