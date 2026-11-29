import { IsArray, IsUUID } from 'class-validator';
import type { ChunkInput } from 'src/app/common-proto/messages/domain_knowledge/chunk/chunk_entities';

export class CreateChunksDto {
  @IsUUID()
  documentId: string;

  /** Replaces the document's chunks. Embedding sizes are checked by the service. */
  @IsArray()
  chunks: ChunkInput[] = [];
}
