import { Injectable, Logger } from '@nestjs/common';
import {
  CreateDocumentRequest,
  DeleteDocumentRequest,
  DeleteDocumentResponse,
  DocumentResponse,
  GetDocumentRequest,
  ListDocumentsRequest,
  ListDocumentsResponse,
  UpdateDocumentNoteRequest,
  UpdateDocumentStatusRequest,
} from 'src/app/common-proto/messages/domain_knowledge/document/document_service';
import {
  DocumentDeletedEvent,
  EVENTS,
} from 'src/app/common/constants/event.constants';
import { notFound } from 'src/app/common/errors/rpc-errors';
import { EventBusService } from 'src/app/common/services/event-bus.service';
import { IDocumentRepository } from '../interfaces/document-repository.interface';
import { IDocumentService } from '../interfaces/document-service.interface';

/** Requests arrive validated: the controller turns them into DTOs first. */
@Injectable()
export class DocumentService extends IDocumentService {
  private readonly logger = new Logger(DocumentService.name);

  constructor(
    private readonly documentRepository: IDocumentRepository,
    private readonly events: EventBusService,
  ) {
    super();
  }

  async CreateDocument(
    payload: CreateDocumentRequest,
  ): Promise<DocumentResponse> {
    return {
      document: await this.documentRepository.CreateDocument(payload),
    };
  }

  async GetDocument(payload: GetDocumentRequest): Promise<DocumentResponse> {
    const document = await this.documentRepository.GetDocument(payload.id);
    if (!document) throw notFound('document', payload.id);
    return { document };
  }

  async ListDocuments(
    query: ListDocumentsRequest,
  ): Promise<ListDocumentsResponse> {
    const { count, items } = await this.documentRepository.ListDocuments(query);
    return { count, items, page: query.page, limit: query.limit };
  }

  async UpdateDocumentStatus(
    payload: UpdateDocumentStatusRequest,
  ): Promise<DocumentResponse> {
    const document =
      await this.documentRepository.UpdateDocumentStatus(payload);
    if (!document) throw notFound('document', payload.id);
    return { document };
  }

  async UpdateDocumentNote(
    payload: UpdateDocumentNoteRequest,
  ): Promise<DocumentResponse> {
    const document = await this.documentRepository.UpdateDocumentNote(payload);
    if (!document) throw notFound('document', payload.id);
    return { document };
  }

  async DeleteDocument(
    request: DeleteDocumentRequest,
  ): Promise<DeleteDocumentResponse> {
    if (!(await this.documentRepository.DeleteDocument(request.id)))
      throw notFound('document', request.id);
    // conversationId is not needed by subscribers today; send what we know.
    await this.events.publish(EVENTS.documentDeleted, {
      documentId: request.id,
      conversationId: '',
    } satisfies DocumentDeletedEvent);
    return { success: true };
  }

  async DeleteDocumentsByConversation(conversationId: string): Promise<number> {
    const ids =
      await this.documentRepository.DeleteDocumentsByConversation(
        conversationId,
      );
    for (const documentId of ids) {
      await this.events.publish(EVENTS.documentDeleted, {
        documentId,
        conversationId,
      } satisfies DocumentDeletedEvent);
    }
    if (ids.length) {
      this.logger.log(
        `conversation ${conversationId}: removed ${ids.length} attachment(s)`,
      );
    }
    return ids.length;
  }
}
