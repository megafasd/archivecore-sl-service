import { Controller } from '@nestjs/common';
import {
  assertUuid,
  ConversationDeletedEvent,
  EVENTS,
  EventBus,
  invalid,
  notFound,
} from '@app/common';
import {
  AppendMessageRequest,
  Conversation,
  ConversationList,
  ConversationServiceController,
  ConversationServiceControllerMethods,
  CreateConversationRequest,
  Empty,
  IdRequest,
  Message,
  MessageList,
  RenameConversationRequest,
} from '@app/contracts/conversation';
import type {
  Conversation as ConversationRow,
  Message as MessageRow,
} from './generated/prisma/client';
import { Prisma } from './generated/prisma/client';
import { PrismaService } from './prisma.service';

const ROLES = ['user', 'assistant'];

@Controller()
@ConversationServiceControllerMethods()
export class ConversationsController implements ConversationServiceController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventBus,
  ) {}

  async create(req: CreateConversationRequest): Promise<Conversation> {
    const row = await this.prisma.conversation.create({
      data: { title: req.title?.trim() || 'New chat' },
    });
    return toConversation(row);
  }

  async list(): Promise<ConversationList> {
    const rows = await this.prisma.conversation.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return { conversations: rows.map(toConversation) };
  }

  async get(req: IdRequest): Promise<Conversation> {
    return toConversation(await this.findOrThrow(req.id));
  }

  async rename(req: RenameConversationRequest): Promise<Conversation> {
    await this.findOrThrow(req.id);
    if (!req.title?.trim()) throw invalid('title must not be empty');
    const row = await this.prisma.conversation.update({
      where: { id: req.id },
      data: { title: req.title.trim() },
    });
    return toConversation(row);
  }

  /** Messages cascade in this database; attachments live elsewhere, so announce it. */
  async delete(req: IdRequest): Promise<Empty> {
    assertUuid(req.id);
    const { count } = await this.prisma.conversation.deleteMany({
      where: { id: req.id },
    });
    if (count === 0) throw notFound('conversation', req.id);
    await this.events.publish(EVENTS.conversationDeleted, {
      conversationId: req.id,
    } satisfies ConversationDeletedEvent);
    return {};
  }

  async appendMessage(req: AppendMessageRequest): Promise<Message> {
    await this.findOrThrow(req.conversationId);
    if (!ROLES.includes(req.role)) throw invalid(`unknown role "${req.role}"`);
    const row = await this.prisma.message.create({
      data: {
        conversationId: req.conversationId,
        role: req.role,
        content: req.content,
        citations: parseJsonArray(req.citationsJson, 'citations_json'),
        attachments: parseJsonArray(req.attachmentsJson, 'attachments_json'),
        promptTokens: req.promptTokens ?? 0,
        completionTokens: req.completionTokens ?? 0,
      },
    });
    return toMessage(row);
  }

  async listMessages(req: IdRequest): Promise<MessageList> {
    await this.findOrThrow(req.id);
    const rows = await this.prisma.message.findMany({
      where: { conversationId: req.id },
      orderBy: { createdAt: 'asc' },
    });
    return { messages: rows.map(toMessage) };
  }

  private async findOrThrow(id: string): Promise<ConversationRow> {
    assertUuid(id);
    const row = await this.prisma.conversation.findUnique({ where: { id } });
    if (!row) throw notFound('conversation', id);
    return row;
  }
}

/** Parses an opaque JSON array field; empty means []. */
function parseJsonArray(
  json: string | undefined,
  field: string,
): Prisma.InputJsonValue {
  if (!json) return [];
  try {
    return JSON.parse(json) as Prisma.InputJsonValue;
  } catch {
    throw invalid(`${field} is not valid JSON`);
  }
}

function toConversation(c: ConversationRow): Conversation {
  return { id: c.id, title: c.title, createdAt: c.createdAt.toISOString() };
}

function toMessage(m: MessageRow): Message {
  return {
    id: m.id,
    conversationId: m.conversationId,
    role: m.role,
    content: m.content,
    citationsJson: JSON.stringify(m.citations ?? []),
    promptTokens: m.promptTokens,
    completionTokens: m.completionTokens,
    createdAt: m.createdAt.toISOString(),
    attachmentsJson: JSON.stringify(m.attachments ?? []),
  };
}
