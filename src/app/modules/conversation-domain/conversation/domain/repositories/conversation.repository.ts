import { Injectable } from '@nestjs/common';
import { Conversation } from 'src/app/common-proto/messages/domain_conversation/conversation/conversation_entities';
import { PageQueryDto, skipOf } from 'src/app/common/dtos/page-query.dto';
import { isRecordNotFound } from 'src/app/common/errors/rpc-errors';
import { PrismaService } from 'src/app/common/services/prisma.service';
import type { conversation } from 'src/generated/prisma/client';
import { IConversationRepository } from '../interfaces/conversation-repository.interface';

@Injectable()
export class ConversationRepository extends IConversationRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async CreateConversation(title: string): Promise<Conversation> {
    return this.toEntity(
      await this.prisma.conversation.create({ data: { title } }),
    );
  }

  async GetConversation(id: string): Promise<Conversation | null> {
    const row = await this.prisma.conversation.findUnique({ where: { id } });
    return row ? this.toEntity(row) : null;
  }

  async ListConversations(
    page: PageQueryDto,
  ): Promise<{ count: number; items: Conversation[] }> {
    const [count, rows] = await this.prisma.$transaction([
      this.prisma.conversation.count(),
      this.prisma.conversation.findMany({
        orderBy: { created_at: 'desc' },
        skip: skipOf(page),
        take: page.limit,
      }),
    ]);
    return { count, items: rows.map((r) => this.toEntity(r)) };
  }

  async UpdateConversation(
    id: string,
    title: string,
  ): Promise<Conversation | null> {
    try {
      return this.toEntity(
        await this.prisma.conversation.update({
          where: { id },
          data: { title },
        }),
      );
    } catch (e) {
      if (isRecordNotFound(e)) return null;
      throw e;
    }
  }

  async DeleteConversation(id: string): Promise<boolean> {
    const { count } = await this.prisma.conversation.deleteMany({
      where: { id },
    });
    return count > 0;
  }

  private toEntity(row: conversation): Conversation {
    return {
      id: row.id,
      title: row.title,
      createdAt: row.created_at.toISOString(),
    };
  }
}
