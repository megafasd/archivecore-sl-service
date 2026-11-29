import { Injectable } from '@nestjs/common';
import {
  ConversationResponse,
  CreateConversationRequest,
  DeleteConversationRequest,
  DeleteConversationResponse,
  GetConversationRequest,
  ListConversationsRequest,
  ListConversationsResponse,
  UpdateConversationRequest,
} from 'src/app/common-proto/messages/domain_conversation/conversation/conversation_service';
import {
  ConversationDeletedEvent,
  EVENTS,
} from 'src/app/common/constants/event.constants';
import { notFound } from 'src/app/common/errors/rpc-errors';
import { EventBusService } from 'src/app/common/services/event-bus.service';
import { IConversationRepository } from '../interfaces/conversation-repository.interface';
import { IConversationService } from '../interfaces/conversation-service.interface';

/** Requests arrive validated: the controller turns them into DTOs first. */
@Injectable()
export class ConversationService extends IConversationService {
  constructor(
    private readonly conversationRepository: IConversationRepository,
    private readonly events: EventBusService,
  ) {
    super();
  }

  async CreateConversation(
    payload: CreateConversationRequest,
  ): Promise<ConversationResponse> {
    return {
      conversation: await this.conversationRepository.CreateConversation(
        payload.title,
      ),
    };
  }

  async GetConversation(
    payload: GetConversationRequest,
  ): Promise<ConversationResponse> {
    const conversation = await this.conversationRepository.GetConversation(
      payload.id,
    );
    if (!conversation) throw notFound('conversation', payload.id);
    return { conversation };
  }

  async ListConversations(
    query: ListConversationsRequest,
  ): Promise<ListConversationsResponse> {
    const { count, items } =
      await this.conversationRepository.ListConversations(query);
    return { count, items, page: query.page, limit: query.limit };
  }

  async UpdateConversation(
    payload: UpdateConversationRequest,
  ): Promise<ConversationResponse> {
    const conversation = await this.conversationRepository.UpdateConversation(
      payload.id,
      payload.title,
    );
    if (!conversation) throw notFound('conversation', payload.id);
    return { conversation };
  }

  async DeleteConversation(
    request: DeleteConversationRequest,
  ): Promise<DeleteConversationResponse> {
    if (!(await this.conversationRepository.DeleteConversation(request.id)))
      throw notFound('conversation', request.id);
    await this.events.publish(EVENTS.conversationDeleted, {
      conversationId: request.id,
    } satisfies ConversationDeletedEvent);
    return { success: true };
  }
}
