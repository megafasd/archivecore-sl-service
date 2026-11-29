import { Conversation } from 'src/app/common-proto/messages/domain_conversation/conversation/conversation_entities';
import { PageQueryDto } from 'src/app/common/dtos/page-query.dto';

export abstract class IConversationRepository {
  abstract CreateConversation(title: string): Promise<Conversation>;

  /** Null when it does not exist. */
  abstract GetConversation(id: string): Promise<Conversation | null>;

  /** Newest first. */
  abstract ListConversations(
    page: PageQueryDto,
  ): Promise<{ count: number; items: Conversation[] }>;

  /** Null when it does not exist. */
  abstract UpdateConversation(
    id: string,
    title: string,
  ): Promise<Conversation | null>;

  /** Deletes it (its messages cascade). False when it did not exist. */
  abstract DeleteConversation(id: string): Promise<boolean>;
}
