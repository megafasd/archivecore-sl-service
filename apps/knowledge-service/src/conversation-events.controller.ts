import { Controller } from '@nestjs/common';
import { EventPattern, Payload, Transport } from '@nestjs/microservices';
import { EVENTS } from '@app/common';
import type { ConversationDeletedEvent } from '@app/common';
import { DocumentsService } from './documents.service';

/** Subscriptions to other services' events. */
@Controller()
export class ConversationEventsController {
  constructor(private readonly documents: DocumentsService) {}

  /** Attachments live and die with their chat, which another service owns. */
  @EventPattern(EVENTS.conversationDeleted, Transport.REDIS)
  async onConversationDeleted(@Payload() event: ConversationDeletedEvent) {
    await this.documents.deleteForConversation(event.conversationId);
  }
}
