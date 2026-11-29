import { Injectable } from '@nestjs/common';
import { Document } from 'src/app/common-proto/messages/domain_knowledge/document/document_entities';
import { skipOf } from 'src/app/common/dtos/page-query.dto';
import { isRecordNotFound } from 'src/app/common/errors/rpc-errors';
import { PrismaService } from 'src/app/common/services/prisma.service';
import { Prisma } from 'src/generated/prisma/client';
import { CreateDocumentDto } from '../dto/create-document.dto';
import { ListDocumentsDto } from '../dto/list-documents.dto';
import { UpdateDocumentNoteDto } from '../dto/update-document-note.dto';
import { UpdateDocumentStatusDto } from '../dto/update-document-status.dto';
import { IDocumentRepository } from '../interfaces/document-repository.interface';

/** Every read includes the chunk count through Prisma's relation count. */
const withChunkCount = { _count: { select: { chunk: true } } } as const;
type DocumentRow = Prisma.documentGetPayload<{
  include: typeof withChunkCount;
}>;

@Injectable()
export class DocumentRepository extends IDocumentRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async CreateDocument(payload: CreateDocumentDto): Promise<Document> {
    const row = await this.prisma.document.create({
      data: {
        filename: payload.filename,
        mime: payload.mime,
        modality: payload.modality,
        scope: payload.scope,
        conversation_id:
          payload.scope === 'conversation' ? payload.conversationId : null,
        size_bytes: BigInt(payload.sizeBytes ?? 0),
      },
      include: withChunkCount,
    });
    return this.toEntity(row);
  }

  async GetDocument(id: string): Promise<Document | null> {
    const row = await this.prisma.document.findUnique({
      where: { id },
      include: withChunkCount,
    });
    return row ? this.toEntity(row) : null;
  }

  async ListDocuments(
    query: ListDocumentsDto,
  ): Promise<{ count: number; items: Document[] }> {
    const where: Prisma.documentWhereInput = {
      ...(query.scope ? { scope: query.scope } : {}),
      ...(query.conversationId
        ? { conversation_id: query.conversationId }
        : {}),
    };
    const [count, rows] = await this.prisma.$transaction([
      this.prisma.document.count({ where }),
      this.prisma.document.findMany({
        where,
        orderBy: { created_at: 'desc' },
        include: withChunkCount,
        skip: skipOf(query),
        take: query.limit,
      }),
    ]);
    return { count, items: rows.map((r) => this.toEntity(r)) };
  }

  async UpdateDocumentStatus(
    payload: UpdateDocumentStatusDto,
  ): Promise<Document | null> {
    return this.updateOrNull(payload.id, {
      status: payload.status,
      error: payload.error ?? '',
      ...(payload.durationMs > 0
        ? { duration_ms: BigInt(payload.durationMs) }
        : {}),
    });
  }

  async UpdateDocumentNote(
    payload: UpdateDocumentNoteDto,
  ): Promise<Document | null> {
    return this.updateOrNull(payload.id, { note: payload.note });
  }

  async DeleteDocument(id: string): Promise<boolean> {
    const { count } = await this.prisma.document.deleteMany({ where: { id } });
    return count > 0;
  }

  async DeleteDocumentsByConversation(
    conversationId: string,
  ): Promise<string[]> {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.document.findMany({
        where: { conversation_id: conversationId },
        select: { id: true },
      });
      await tx.document.deleteMany({
        where: { conversation_id: conversationId },
      });
      return rows.map((r) => r.id);
    });
  }

  private async updateOrNull(
    id: string,
    data: Prisma.documentUpdateInput,
  ): Promise<Document | null> {
    try {
      const row = await this.prisma.document.update({
        where: { id },
        data,
        include: withChunkCount,
      });
      return this.toEntity(row);
    } catch (e) {
      if (isRecordNotFound(e)) return null;
      throw e;
    }
  }

  private toEntity(row: DocumentRow): Document {
    return {
      id: row.id,
      filename: row.filename,
      mime: row.mime,
      modality: row.modality,
      scope: row.scope,
      conversationId: row.conversation_id ?? '',
      status: row.status,
      error: row.error,
      durationMs: row.duration_ms === null ? 0 : Number(row.duration_ms),
      sizeBytes: Number(row.size_bytes),
      chunkCount: row._count.chunk,
      createdAt: row.created_at.toISOString(),
      note: row.note,
    };
  }
}
