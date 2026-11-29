import { Controller } from '@nestjs/common';
import { EventPattern, Payload, Transport } from '@nestjs/microservices';
import {
  type ConversationDeletedEvent,
  EVENTS,
} from 'src/app/common/constants/event.constants';
import { IChunkService } from 'src/app/modules/knowledge-domain/chunk/domain/interfaces/chunk-service.interface';
import { IDocumentService } from '../interfaces/document-service.interface';

/** Subscriptions to the conversation domain's events. */
@Controller()
export class ConversationEventController {
  constructor(
    private readonly documentService: IDocumentService,
    private readonly chunkService: IChunkService,
  ) {}

  /**
   * Attachments and per-chat chunk overrides live and die with their chat,
   * which another domain owns.
   */
  @EventPattern(EVENTS.conversationDeleted, Transport.REDIS)
  async onConversationDeleted(@Payload() event: ConversationDeletedEvent) {
    await this.documentService.DeleteDocumentsByConversation(
      event.conversationId,
    );
    await this.chunkService.DeleteOverridesByConversation(event.conversationId);
  }
}
