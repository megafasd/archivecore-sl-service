import { Injectable } from '@nestjs/common';
import {
  CreateMessageRequest,
  ListMessagesRequest,
  ListMessagesResponse,
  MessageResponse,
} from 'src/app/common-proto/messages/domain_conversation/message/message_service';
import { IConversationService } from '../../../conversation/domain/interfaces/conversation-service.interface';
import { IMessageRepository } from '../interfaces/message-repository.interface';
import { IMessageService } from '../interfaces/message-service.interface';

/** Requests arrive validated: the controller turns them into DTOs first. */
@Injectable()
export class MessageService extends IMessageService {
  constructor(
    private readonly messageRepository: IMessageRepository,
    private readonly conversationService: IConversationService,
  ) {
    super();
  }

  async CreateMessage(payload: CreateMessageRequest): Promise<MessageResponse> {
    await this.conversationService.GetConversation({
      id: payload.conversationId,
    });
    return {
      message: await this.messageRepository.CreateMessage(payload),
    };
  }

  async ListMessages(
    query: ListMessagesRequest,
  ): Promise<ListMessagesResponse> {
    await this.conversationService.GetConversation({
      id: query.conversationId,
    });
    const { count, items } = await this.messageRepository.ListMessages(
      query.conversationId,
      query,
    );
    return { count, items, page: query.page, limit: query.limit };
  }
}
