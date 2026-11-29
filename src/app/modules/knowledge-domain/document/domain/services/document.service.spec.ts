import { RpcException } from '@nestjs/microservices';
import { Document } from 'src/app/common-proto/messages/domain_knowledge/document/document_entities';
import { EVENTS } from 'src/app/common/constants/event.constants';
import { EventBusService } from 'src/app/common/services/event-bus.service';
import { IDocumentRepository } from '../interfaces/document-repository.interface';
import { DocumentService } from './document.service';

const ID = '0192f3a0-0000-7000-8000-000000000001';
const CONV = '0192f3a0-0000-7000-8000-0000000000c1';

const doc = (over: Partial<Document> = {}): Document => ({
  id: ID,
  filename: 'a.txt',
  mime: 'text/plain',
  modality: 'text',
  scope: 'library',
  conversationId: '',
  status: 'queued',
  error: '',
  durationMs: 0,
  sizeBytes: 1,
  chunkCount: 0,
  createdAt: '2026-11-29T00:00:00.000Z',
  note: '',
  ...over,
});

describe('DocumentService', () => {
  let repo: jest.Mocked<IDocumentRepository>;
  let events: jest.Mocked<Pick<EventBusService, 'publish'>>;
  let service: DocumentService;

  beforeEach(() => {
    repo = {
      CreateDocument: jest.fn(),
      GetDocument: jest.fn(),
      ListDocuments: jest.fn(),
      UpdateDocumentStatus: jest.fn(),
      UpdateDocumentNote: jest.fn(),
      DeleteDocument: jest.fn(),
      DeleteDocumentsByConversation: jest.fn(),
    };
    events = { publish: jest.fn().mockResolvedValue(undefined) };
    service = new DocumentService(repo, events as unknown as EventBusService);
  });

  it('wraps a created document in DocumentResponse', async () => {
    repo.CreateDocument.mockResolvedValue(doc());
    await expect(
      service.CreateDocument({
        filename: 'a.txt',
        mime: 'text/plain',
        modality: 'text',
        scope: 'library',
        conversationId: '',
        sizeBytes: 1,
      }),
    ).resolves.toEqual({ document: doc() });
  });

  it('throws NOT_FOUND for a missing document', async () => {
    repo.GetDocument.mockResolvedValue(null);
    await expect(service.GetDocument({ id: ID })).rejects.toBeInstanceOf(
      RpcException,
    );
  });

  it('returns the page it was asked for with the total count', async () => {
    repo.ListDocuments.mockResolvedValue({ count: 3, items: [doc()] });
    await expect(
      service.ListDocuments({
        page: 2,
        limit: 1,
        scope: '',
        conversationId: '',
      }),
    ).resolves.toEqual({ count: 3, items: [doc()], page: 2, limit: 1 });
  });

  it('throws NOT_FOUND when a status update hits a deleted document', async () => {
    repo.UpdateDocumentStatus.mockResolvedValue(null);
    await expect(
      service.UpdateDocumentStatus({
        id: ID,
        status: 'ready',
        error: '',
        durationMs: 0,
      }),
    ).rejects.toThrow(/not found/);
  });

  it('throws NOT_FOUND when a note update hits a missing document', async () => {
    repo.UpdateDocumentNote.mockResolvedValue(null);
    await expect(
      service.UpdateDocumentNote({ id: ID, note: 'x' }),
    ).rejects.toThrow(/not found/);
  });

  it('returns the updated note', async () => {
    repo.UpdateDocumentNote.mockResolvedValue(doc({ note: 'x' }));
    await expect(
      service.UpdateDocumentNote({ id: ID, note: 'x' }),
    ).resolves.toEqual({ document: doc({ note: 'x' }) });
  });

  it('publishes document.deleted after deleting', async () => {
    repo.DeleteDocument.mockResolvedValue(true);
    await expect(service.DeleteDocument({ id: ID })).resolves.toEqual({
      success: true,
    });
    expect(events.publish).toHaveBeenCalledWith(EVENTS.documentDeleted, {
      documentId: ID,
      conversationId: '',
    });
  });

  it('does not publish when there was nothing to delete', async () => {
    repo.DeleteDocument.mockResolvedValue(false);
    await expect(service.DeleteDocument({ id: ID })).rejects.toThrow(
      /not found/,
    );
    expect(events.publish).not.toHaveBeenCalled();
  });

  it("deletes a conversation's attachments and announces each", async () => {
    repo.DeleteDocumentsByConversation.mockResolvedValue(['d1', 'd2']);
    await expect(service.DeleteDocumentsByConversation(CONV)).resolves.toBe(2);
    expect(events.publish).toHaveBeenCalledTimes(2);
    expect(events.publish).toHaveBeenCalledWith(EVENTS.documentDeleted, {
      documentId: 'd2',
      conversationId: CONV,
    });
  });
});
