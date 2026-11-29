import { EVENTS } from 'src/app/common/constants/event.constants';
import { EventBusService } from 'src/app/common/services/event-bus.service';
import { IConversationRepository } from '../interfaces/conversation-repository.interface';
import { ConversationService } from './conversation.service';

const ID = '0192f3a0-0000-7000-8000-0000000000c1';
const conversation = {
  id: ID,
  title: 'Chat',
  createdAt: '2026-11-29T00:00:00.000Z',
};

describe('ConversationService', () => {
  let repo: jest.Mocked<IConversationRepository>;
  let events: jest.Mocked<Pick<EventBusService, 'publish'>>;
  let service: ConversationService;

  beforeEach(() => {
    repo = {
      CreateConversation: jest.fn(),
      GetConversation: jest.fn(),
      ListConversations: jest.fn(),
      UpdateConversation: jest.fn(),
      DeleteConversation: jest.fn(),
    };
    events = { publish: jest.fn().mockResolvedValue(undefined) };
    service = new ConversationService(
      repo,
      events as unknown as EventBusService,
    );
  });

  it('creates a conversation', async () => {
    repo.CreateConversation.mockResolvedValue(conversation);
    await expect(
      service.CreateConversation({ title: 'Chat' }),
    ).resolves.toEqual({ conversation });
  });

  it('gets a conversation or throws NOT_FOUND', async () => {
    repo.GetConversation.mockResolvedValueOnce(conversation);
    await expect(service.GetConversation({ id: ID })).resolves.toEqual({
      conversation,
    });
    repo.GetConversation.mockResolvedValueOnce(null);
    await expect(service.GetConversation({ id: ID })).rejects.toThrow(
      /not found/,
    );
  });

  it('lists a page of conversations', async () => {
    repo.ListConversations.mockResolvedValue({
      count: 1,
      items: [conversation],
    });
    await expect(
      service.ListConversations({ page: 1, limit: 100 }),
    ).resolves.toEqual({
      count: 1,
      items: [conversation],
      page: 1,
      limit: 100,
    });
  });

  it('renames a conversation or throws NOT_FOUND', async () => {
    repo.UpdateConversation.mockResolvedValueOnce({
      ...conversation,
      title: 'New',
    });
    await expect(
      service.UpdateConversation({ id: ID, title: 'New' }),
    ).resolves.toEqual({ conversation: { ...conversation, title: 'New' } });
    repo.UpdateConversation.mockResolvedValueOnce(null);
    await expect(
      service.UpdateConversation({ id: ID, title: 'New' }),
    ).rejects.toThrow(/not found/);
  });

  it('publishes conversation.deleted so the knowledge domain drops attachments', async () => {
    repo.DeleteConversation.mockResolvedValue(true);
    await expect(service.DeleteConversation({ id: ID })).resolves.toEqual({
      success: true,
    });
    expect(events.publish).toHaveBeenCalledWith(EVENTS.conversationDeleted, {
      conversationId: ID,
    });
  });

  it('does not publish when there was nothing to delete', async () => {
    repo.DeleteConversation.mockResolvedValue(false);
    await expect(service.DeleteConversation({ id: ID })).rejects.toThrow(
      /not found/,
    );
    expect(events.publish).not.toHaveBeenCalled();
  });
});
