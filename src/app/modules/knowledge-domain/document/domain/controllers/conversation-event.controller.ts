import { Controller } from '@nestjs/common';
import { EventPattern, Payload, Transport } from '@nestjs/microservices';
import {
  type ConversationDeletedEvent,
  EVENTS,
} from 'src/app/common/constants/event.constants';
import { IDocumentService } from '../interfaces/document-service.interface';

/** Subscriptions to the conversation domain's events. */
@Controller()
export class ConversationEventController {
  constructor(private readonly documentService: IDocumentService) {}

  /** Attachments live and die with their chat, which another domain owns. */
  @EventPattern(EVENTS.conversationDeleted, Transport.REDIS)
  async onConversationDeleted(@Payload() event: ConversationDeletedEvent) {
    await this.documentService.DeleteDocumentsByConversation(
      event.conversationId,
    );
  }
}
