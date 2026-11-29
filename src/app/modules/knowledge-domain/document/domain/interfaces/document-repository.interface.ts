import { Document } from 'src/app/common-proto/messages/domain_knowledge/document/document_entities';
import { CreateDocumentDto } from '../dto/create-document.dto';
import { ListDocumentsDto } from '../dto/list-documents.dto';
import { UpdateDocumentNoteDto } from '../dto/update-document-note.dto';
import { UpdateDocumentStatusDto } from '../dto/update-document-status.dto';

export abstract class IDocumentRepository {
  abstract CreateDocument(payload: CreateDocumentDto): Promise<Document>;

  /** Null when it does not exist. */
  abstract GetDocument(id: string): Promise<Document | null>;

  /** Newest first. */
  abstract ListDocuments(
    query: ListDocumentsDto,
  ): Promise<{ count: number; items: Document[] }>;

  /** Null when it does not exist (e.g. deleted mid-ingestion). */
  abstract UpdateDocumentStatus(
    payload: UpdateDocumentStatusDto,
  ): Promise<Document | null>;

  /** Null when it does not exist. */
  abstract UpdateDocumentNote(
    payload: UpdateDocumentNoteDto,
  ): Promise<Document | null>;

  /** Deletes it (its chunks cascade). False when it did not exist. */
  abstract DeleteDocument(id: string): Promise<boolean>;

  /** Deletes every attachment of a conversation and returns their ids. */
  abstract DeleteDocumentsByConversation(
    conversationId: string,
  ): Promise<string[]>;
}
