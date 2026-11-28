import { Controller } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { assertUuid, invalid, notFound } from '../common/rpc-errors';
import { ConversationEntity, MessageEntity } from '../database/entities';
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
} from '../generated/rag';

const ROLES = ['user', 'assistant'];

@Controller()
@ConversationServiceControllerMethods()
export class ConversationsController implements ConversationServiceController {
  constructor(
    @InjectRepository(ConversationEntity)
    private readonly conversations: Repository<ConversationEntity>,
    @InjectRepository(MessageEntity)
    private readonly messages: Repository<MessageEntity>,
  ) {}

  async create(req: CreateConversationRequest): Promise<Conversation> {
    const saved = await this.conversations.save(
      this.conversations.create({ title: req.title?.trim() || 'New chat' }),
    );
    return toConversation(saved);
  }

  async list(): Promise<ConversationList> {
    const rows = await this.conversations.find({
      order: { createdAt: 'DESC' },
    });
    return { conversations: rows.map(toConversation) };
  }

  async get(req: IdRequest): Promise<Conversation> {
    return toConversation(await this.findOrThrow(req.id));
  }

  async rename(req: RenameConversationRequest): Promise<Conversation> {
    const conversation = await this.findOrThrow(req.id);
    if (!req.title?.trim()) throw invalid('title must not be empty');
    conversation.title = req.title.trim();
    return toConversation(await this.conversations.save(conversation));
  }

  async delete(req: IdRequest): Promise<Empty> {
    assertUuid(req.id);
    // Messages and conversation-scoped documents (and their chunks) cascade.
    const result = await this.conversations.delete(req.id);
    if (!result.affected) throw notFound('conversation', req.id);
    return {};
  }

  async appendMessage(req: AppendMessageRequest): Promise<Message> {
    await this.findOrThrow(req.conversationId);
    if (!ROLES.includes(req.role)) throw invalid(`unknown role "${req.role}"`);
    const saved = await this.messages.save(
      this.messages.create({
        conversationId: req.conversationId,
        role: req.role,
        content: req.content,
        citations: parseCitations(req.citationsJson),
        promptTokens: req.promptTokens ?? 0,
        completionTokens: req.completionTokens ?? 0,
      }),
    );
    return toMessage(saved);
  }

  async listMessages(req: IdRequest): Promise<MessageList> {
    await this.findOrThrow(req.id);
    const rows = await this.messages.find({
      where: { conversationId: req.id },
      order: { createdAt: 'ASC' },
    });
    return { messages: rows.map(toMessage) };
  }

  private async findOrThrow(id: string): Promise<ConversationEntity> {
    assertUuid(id);
    const conversation = await this.conversations.findOneBy({ id });
    if (!conversation) throw notFound('conversation', id);
    return conversation;
  }
}

function parseCitations(json: string): unknown {
  if (!json) return [];
  try {
    return JSON.parse(json);
  } catch {
    throw invalid('citations_json is not valid JSON');
  }
}

function toConversation(c: ConversationEntity): Conversation {
  return { id: c.id, title: c.title, createdAt: c.createdAt.toISOString() };
}

function toMessage(m: MessageEntity): Message {
  return {
    id: m.id,
    conversationId: m.conversationId,
    role: m.role,
    content: m.content,
    citationsJson: JSON.stringify(m.citations ?? []),
    promptTokens: m.promptTokens,
    completionTokens: m.completionTokens,
    createdAt: m.createdAt.toISOString(),
  };
}
