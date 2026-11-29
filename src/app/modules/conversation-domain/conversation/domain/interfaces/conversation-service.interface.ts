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

export abstract class IConversationService {
  abstract CreateConversation(
    payload: CreateConversationRequest,
  ): Promise<ConversationResponse>;

  /** Throws NOT_FOUND when it does not exist. */
  abstract GetConversation(
    payload: GetConversationRequest,
  ): Promise<ConversationResponse>;

  abstract ListConversations(
    query: ListConversationsRequest,
  ): Promise<ListConversationsResponse>;

  abstract UpdateConversation(
    payload: UpdateConversationRequest,
  ): Promise<ConversationResponse>;

  /** Publishes conversation.deleted: attachments live in the knowledge domain. */
  abstract DeleteConversation(
    request: DeleteConversationRequest,
  ): Promise<DeleteConversationResponse>;
}
