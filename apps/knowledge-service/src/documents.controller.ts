import { Controller } from '@nestjs/common';
import { assertUuid, invalid, notFound } from '@app/common';
import {
  CreateDocumentRequest,
  Document,
  DocumentList,
  DocumentServiceController,
  DocumentServiceControllerMethods,
  Empty,
  IdRequest,
  ListDocumentsRequest,
  UpdateNoteRequest,
  UpdateStatusRequest,
} from '@app/contracts/knowledge';
import { DocumentsService } from './documents.service';
import { Prisma } from './generated/prisma/client';
import { PrismaService } from './prisma.service';

/** A note is a few facts (artist, speaker, a correction), not a document. */
const MAX_NOTE_LENGTH = 500;
const MODALITIES = ['text', 'audio', 'video'];
const SCOPES = ['library', 'conversation'];
const STATUSES = [
  'queued',
  'extracting',
  'transcribing',
  'captioning',
  'analyzing',
  'embedding',
  'ready',
  'failed',
];

/** Every read includes the chunk count through Prisma's relation count. */
const withChunkCount = { _count: { select: { chunks: true } } } as const;
type DocumentRow = Prisma.DocumentGetPayload<{
  include: typeof withChunkCount;
}>;

@Controller()
@DocumentServiceControllerMethods()
export class DocumentsController implements DocumentServiceController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly documents: DocumentsService,
  ) {}

  async create(req: CreateDocumentRequest): Promise<Document> {
    if (!MODALITIES.includes(req.modality))
      throw invalid(`unknown modality "${req.modality}"`);
    if (!SCOPES.includes(req.scope))
      throw invalid(`unknown scope "${req.scope}"`);
    if (req.scope === 'conversation')
      assertUuid(req.conversationId, 'conversation_id');

    const doc = await this.prisma.document.create({
      data: {
        filename: req.filename,
        mime: req.mime,
        modality: req.modality,
        scope: req.scope,
        conversationId:
          req.scope === 'conversation' ? req.conversationId : null,
        sizeBytes: BigInt(req.sizeBytes ?? 0),
      },
      include: withChunkCount,
    });
    return toDocument(doc);
  }

  async updateStatus(req: UpdateStatusRequest): Promise<Document> {
    assertUuid(req.id);
    if (!STATUSES.includes(req.status))
      throw invalid(`unknown status "${req.status}"`);
    try {
      const doc = await this.prisma.document.update({
        where: { id: req.id },
        data: {
          status: req.status,
          error: req.error ?? '',
          ...(req.durationMs > 0 ? { durationMs: BigInt(req.durationMs) } : {}),
        },
        include: withChunkCount,
      });
      return toDocument(doc);
    } catch (e) {
      // P2025: the record to update does not exist (e.g. deleted mid-ingestion).
      if ((e as { code?: string }).code === 'P2025')
        throw notFound('document', req.id);
      throw e;
    }
  }

  async get(req: IdRequest): Promise<Document> {
    assertUuid(req.id);
    const doc = await this.prisma.document.findUnique({
      where: { id: req.id },
      include: withChunkCount,
    });
    if (!doc) throw notFound('document', req.id);
    return toDocument(doc);
  }

  async list(req: ListDocumentsRequest): Promise<DocumentList> {
    if (req.conversationId) assertUuid(req.conversationId, 'conversation_id');
    const docs = await this.prisma.document.findMany({
      where: {
        ...(req.scope ? { scope: req.scope } : {}),
        ...(req.conversationId ? { conversationId: req.conversationId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: withChunkCount,
    });
    return { documents: docs.map(toDocument) };
  }

  async delete(req: IdRequest): Promise<Empty> {
    assertUuid(req.id);
    if (!(await this.documents.delete(req.id)))
      throw notFound('document', req.id);
    return {};
  }

  async updateNote(req: UpdateNoteRequest): Promise<Document> {
    assertUuid(req.id);
    const note = (req.note ?? '').trim();
    if (note.length > MAX_NOTE_LENGTH)
      throw invalid(`note is longer than ${MAX_NOTE_LENGTH} characters`);
    try {
      const doc = await this.prisma.document.update({
        where: { id: req.id },
        data: { note },
        include: withChunkCount,
      });
      return toDocument(doc);
    } catch (e) {
      if ((e as { code?: string }).code === 'P2025')
        throw notFound('document', req.id);
      throw e;
    }
  }
}

function toDocument(d: DocumentRow): Document {
  return {
    id: d.id,
    filename: d.filename,
    mime: d.mime,
    modality: d.modality,
    scope: d.scope,
    conversationId: d.conversationId ?? '',
    status: d.status,
    error: d.error,
    durationMs: d.durationMs === null ? 0 : Number(d.durationMs),
    sizeBytes: Number(d.sizeBytes),
    chunkCount: d._count.chunks,
    createdAt: d.createdAt.toISOString(),
    note: d.note,
  };
}
