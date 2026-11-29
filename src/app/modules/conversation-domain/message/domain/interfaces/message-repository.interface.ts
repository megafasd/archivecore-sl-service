import { Message } from 'src/app/common-proto/messages/domain_conversation/message/message_entities';
import { PageQueryDto } from 'src/app/common/dtos/page-query.dto';
import { CreateMessageDto } from '../dto/create-message.dto';

export abstract class IMessageRepository {
  abstract CreateMessage(payload: CreateMessageDto): Promise<Message>;

  /** Oldest first. */
  abstract ListMessages(
    conversationId: string,
    page: PageQueryDto,
  ): Promise<{ count: number; items: Message[] }>;
}
