import { Controller } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere, Repository } from 'typeorm';
import { assertUuid, invalid, notFound } from '../common/rpc-errors';
import { DocumentEntity } from '../database/entities';
import {
  CreateDocumentRequest,
  Document,
  DocumentList,
  DocumentServiceController,
  DocumentServiceControllerMethods,
  Empty,
  IdRequest,
  ListDocumentsRequest,
  UpdateStatusRequest,
} from '../generated/rag';

const MODALITIES = ['text', 'audio', 'video'];
const SCOPES = ['library', 'conversation'];
const STATUSES = [
  'queued',
  'extracting',
  'transcribing',
  'captioning',
  'embedding',
  'ready',
  'failed',
];

@Controller()
@DocumentServiceControllerMethods()
export class DocumentsController implements DocumentServiceController {
  constructor(
    @InjectRepository(DocumentEntity)
    private readonly docs: Repository<DocumentEntity>,
    private readonly db: DataSource,
  ) {}

  async create(req: CreateDocumentRequest): Promise<Document> {
    if (!MODALITIES.includes(req.modality))
      throw invalid(`unknown modality "${req.modality}"`);
    if (!SCOPES.includes(req.scope))
      throw invalid(`unknown scope "${req.scope}"`);
    if (req.scope === 'conversation')
      assertUuid(req.conversationId, 'conversation_id');

    const saved = await this.docs.save(
      this.docs.create({
        filename: req.filename,
        mime: req.mime,
        modality: req.modality,
        scope: req.scope,
        conversationId:
          req.scope === 'conversation' ? req.conversationId : null,
        status: 'queued',
        error: '',
        durationMs: null,
        sizeBytes: req.sizeBytes ?? 0,
      }),
    );
    return toDocument(saved, 0);
  }

  async updateStatus(req: UpdateStatusRequest): Promise<Document> {
    assertUuid(req.id);
    if (!STATUSES.includes(req.status))
      throw invalid(`unknown status "${req.status}"`);
    const doc = await this.findOrThrow(req.id);
    doc.status = req.status;
    doc.error = req.error ?? '';
    if (req.durationMs > 0) doc.durationMs = req.durationMs;
    await this.docs.save(doc);
    return toDocument(doc, (await this.chunkCounts([doc.id])).get(doc.id) ?? 0);
  }

  async get(req: IdRequest): Promise<Document> {
    assertUuid(req.id);
    const doc = await this.findOrThrow(req.id);
    return toDocument(doc, (await this.chunkCounts([doc.id])).get(doc.id) ?? 0);
  }

  async list(req: ListDocumentsRequest): Promise<DocumentList> {
    const where: FindOptionsWhere<DocumentEntity> = {};
    if (req.scope) where.scope = req.scope;
    if (req.conversationId) {
      assertUuid(req.conversationId, 'conversation_id');
      where.conversationId = req.conversationId;
    }
    const docs = await this.docs.find({ where, order: { createdAt: 'DESC' } });
    const counts = await this.chunkCounts(docs.map((d) => d.id));
    return { documents: docs.map((d) => toDocument(d, counts.get(d.id) ?? 0)) };
  }

  async delete(req: IdRequest): Promise<Empty> {
    assertUuid(req.id);
    const result = await this.docs.delete(req.id); // chunks cascade
    if (!result.affected) throw notFound('document', req.id);
    return {};
  }

  private async findOrThrow(id: string): Promise<DocumentEntity> {
    const doc = await this.docs.findOneBy({ id });
    if (!doc) throw notFound('document', id);
    return doc;
  }

  private async chunkCounts(ids: string[]): Promise<Map<string, number>> {
    if (ids.length === 0) return new Map();
    const rows: { document_id: string; n: number }[] = await this.db.query(
      `SELECT document_id, count(*)::int AS n FROM chunks
       WHERE document_id = ANY($1::uuid[]) GROUP BY document_id`,
      [ids],
    );
    return new Map(rows.map((r) => [r.document_id, r.n]));
  }
}

function toDocument(d: DocumentEntity, chunkCount: number): Document {
  return {
    id: d.id,
    filename: d.filename,
    mime: d.mime,
    modality: d.modality,
    scope: d.scope,
    conversationId: d.conversationId ?? '',
    status: d.status,
    error: d.error,
    durationMs: d.durationMs ?? 0,
    sizeBytes: d.sizeBytes,
    chunkCount,
    createdAt: d.createdAt.toISOString(),
  };
}
