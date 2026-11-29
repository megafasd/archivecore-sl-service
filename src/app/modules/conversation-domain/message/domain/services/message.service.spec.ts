import { notFound } from 'src/app/common/errors/rpc-errors';
import { IConversationService } from '../../../conversation/domain/interfaces/conversation-service.interface';
import { IMessageRepository } from '../interfaces/message-repository.interface';
import { MessageService } from './message.service';

const CONV = '0192f3a0-0000-7000-8000-0000000000c1';
const message = {
  id: '0192f3a0-0000-7000-8000-0000000000e1',
  conversationId: CONV,
  role: 'user',
  content: 'hi',
  citationsJson: '[]',
  promptTokens: 0,
  completionTokens: 0,
  createdAt: '2026-11-29T00:00:00.000Z',
  attachmentsJson: '[]',
  personality: 'neutral',
};
const request = {
  conversationId: CONV,
  role: 'user',
  content: 'hi',
  citationsJson: '',
  promptTokens: 0,
  completionTokens: 0,
  attachmentsJson: '',
  personality: '',
};

describe('MessageService', () => {
  let repo: jest.Mocked<IMessageRepository>;
  let conversations: { GetConversation: jest.Mock };
  let service: MessageService;

  beforeEach(() => {
    repo = { CreateMessage: jest.fn(), ListMessages: jest.fn() };
    conversations = {
      GetConversation: jest.fn().mockResolvedValue({ conversation: {} }),
    };
    service = new MessageService(
      repo,
      conversations as unknown as IConversationService,
    );
  });

  it('appends a message to an existing conversation', async () => {
    repo.CreateMessage.mockResolvedValue(message);
    await expect(service.CreateMessage(request)).resolves.toEqual({ message });
    expect(conversations.GetConversation).toHaveBeenCalledWith({ id: CONV });
  });

  it('refuses a message for a missing conversation', async () => {
    conversations.GetConversation.mockRejectedValue(
      notFound('conversation', CONV),
    );
    await expect(service.CreateMessage(request)).rejects.toThrow(/not found/);
    expect(repo.CreateMessage).not.toHaveBeenCalled();
  });

  it('lists a page of messages', async () => {
    repo.ListMessages.mockResolvedValue({ count: 1, items: [message] });
    await expect(
      service.ListMessages({ conversationId: CONV, page: 1, limit: 100 }),
    ).resolves.toEqual({ count: 1, items: [message], page: 1, limit: 100 });
    expect(repo.ListMessages).toHaveBeenCalledWith(CONV, {
      conversationId: CONV,
      page: 1,
      limit: 100,
    });
  });
});
