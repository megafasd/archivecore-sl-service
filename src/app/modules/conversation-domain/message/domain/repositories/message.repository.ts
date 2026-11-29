import { Injectable } from '@nestjs/common';
import { Message } from 'src/app/common-proto/messages/domain_conversation/message/message_entities';
import { PageQueryDto, skipOf } from 'src/app/common/dtos/page-query.dto';
import { PrismaService } from 'src/app/common/services/prisma.service';
import type { message, Prisma } from 'src/generated/prisma/client';
import { CreateMessageDto } from '../dto/create-message.dto';
import { IMessageRepository } from '../interfaces/message-repository.interface';

@Injectable()
export class MessageRepository extends IMessageRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async CreateMessage(payload: CreateMessageDto): Promise<Message> {
    const row = await this.prisma.message.create({
      data: {
        conversation_id: payload.conversationId,
        role: payload.role,
        content: payload.content,
        citations: parseJsonArray(payload.citationsJson),
        attachments: parseJsonArray(payload.attachmentsJson),
        prompt_tokens: payload.promptTokens ?? 0,
        completion_tokens: payload.completionTokens ?? 0,
        personality: payload.personality || 'neutral',
      },
    });
    return this.toEntity(row);
  }

  async ListMessages(
    conversationId: string,
    page: PageQueryDto,
  ): Promise<{ count: number; items: Message[] }> {
    const where = { conversation_id: conversationId };
    const [count, rows] = await this.prisma.$transaction([
      this.prisma.message.count({ where }),
      this.prisma.message.findMany({
        where,
        orderBy: { created_at: 'asc' },
        skip: skipOf(page),
        take: page.limit,
      }),
    ]);
    return { count, items: rows.map((r) => this.toEntity(r)) };
  }

  private toEntity(row: message): Message {
    return {
      id: row.id,
      conversationId: row.conversation_id,
      role: row.role,
      content: row.content,
      citationsJson: JSON.stringify(row.citations ?? []),
      promptTokens: row.prompt_tokens,
      completionTokens: row.completion_tokens,
      createdAt: row.created_at.toISOString(),
      attachmentsJson: JSON.stringify(row.attachments ?? []),
      personality: row.personality,
    };
  }
}

/** The DTO has already checked it is valid JSON; unset means []. */
function parseJsonArray(json: string | undefined): Prisma.InputJsonValue {
  return json ? (JSON.parse(json) as Prisma.InputJsonValue) : [];
}
