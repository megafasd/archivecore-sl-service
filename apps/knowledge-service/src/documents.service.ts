import { Injectable, Logger } from '@nestjs/common';
import { DocumentDeletedEvent, EVENTS, EventBus } from '@app/common';
import { PrismaService } from './prisma.service';

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventBus,
  ) {}

  /** Deletes a document (its chunks cascade) and announces it. False if it did not exist. */
  async delete(id: string): Promise<boolean> {
    const deleted = await this.prisma.document.deleteMany({ where: { id } });
    if (deleted.count === 0) return false;
    // conversationId is not needed by subscribers today; send what we know.
    await this.events.publish(EVENTS.documentDeleted, {
      documentId: id,
      conversationId: '',
    } satisfies DocumentDeletedEvent);
    return true;
  }

  /** Reaction to conversation.deleted: a chat's attachments go with it. */
  async deleteForConversation(conversationId: string): Promise<number> {
    const docs = await this.prisma.document.findMany({
      where: { conversationId },
      select: { id: true },
    });
    await this.prisma.document.deleteMany({ where: { conversationId } });
    for (const d of docs) {
      await this.events.publish(EVENTS.documentDeleted, {
        documentId: d.id,
        conversationId,
      } satisfies DocumentDeletedEvent);
    }
    if (docs.length) {
      this.logger.log(
        `conversation ${conversationId}: removed ${docs.length} attachment(s)`,
      );
    }
    return docs.length;
  }
}
