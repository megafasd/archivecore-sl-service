import {
  CreateMessageRequest,
  ListMessagesRequest,
  ListMessagesResponse,
  MessageResponse,
} from 'src/app/common-proto/messages/domain_conversation/message/message_service';

export abstract class IMessageService {
  /** Throws NOT_FOUND when the conversation does not exist. */
  abstract CreateMessage(
    payload: CreateMessageRequest,
  ): Promise<MessageResponse>;

  /** Throws NOT_FOUND when the conversation does not exist. */
  abstract ListMessages(
    query: ListMessagesRequest,
  ): Promise<ListMessagesResponse>;
}
