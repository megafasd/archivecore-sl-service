import { Module } from '@nestjs/common';
import { ChunkModule } from '../chunk/chunk.module';
import { ConversationEventController } from './domain/controllers/conversation-event.controller';
import { DocumentGrpcController } from './domain/controllers/document.grpc.controller';
import { IDocumentRepository } from './domain/interfaces/document-repository.interface';
import { IDocumentService } from './domain/interfaces/document-service.interface';
import { DocumentRepository } from './domain/repositories/document.repository';
import { DocumentService } from './domain/services/document.service';

@Module({
  imports: [ChunkModule],
  controllers: [DocumentGrpcController, ConversationEventController],
  providers: [
    { provide: IDocumentRepository, useClass: DocumentRepository },
    { provide: IDocumentService, useClass: DocumentService },
  ],
  exports: [IDocumentService],
})
export class DocumentModule {}
