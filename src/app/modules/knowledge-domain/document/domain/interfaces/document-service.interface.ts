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

export abstract class IDocumentService {
  abstract CreateDocument(
    payload: CreateDocumentRequest,
  ): Promise<DocumentResponse>;

  abstract GetDocument(payload: GetDocumentRequest): Promise<DocumentResponse>;

  abstract ListDocuments(
    query: ListDocumentsRequest,
  ): Promise<ListDocumentsResponse>;

  abstract UpdateDocumentStatus(
    payload: UpdateDocumentStatusRequest,
  ): Promise<DocumentResponse>;

  abstract UpdateDocumentNote(
    payload: UpdateDocumentNoteRequest,
  ): Promise<DocumentResponse>;

  /** Publishes document.deleted. */
  abstract DeleteDocument(
    request: DeleteDocumentRequest,
  ): Promise<DeleteDocumentResponse>;

  /** Reaction to conversation.deleted: a chat's attachments go with it. */
  abstract DeleteDocumentsByConversation(
    conversationId: string,
  ): Promise<number>;
}
