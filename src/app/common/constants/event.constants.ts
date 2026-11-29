/**
 * Domain events on the Redis bus. Every module that cares subscribes; the
 * publisher does not know who they are. Payload shapes are duplicated in the
 * business layer (src/app/common/constants/event.constants.ts) and must stay in sync.
 */
export const EVENTS = {
  /** conversation domain -> knowledge domain deletes the chat's attachments. */
  conversationDeleted: 'conversation.deleted',
  /** knowledge domain -> business layer removes files and cancels ingestion. */
  documentDeleted: 'document.deleted',
} as const;

export interface ConversationDeletedEvent {
  conversationId: string;
}

export interface DocumentDeletedEvent {
  documentId: string;
  conversationId: string;
}

export const EVENT_BUS_CLIENT = 'EVENT_BUS_CLIENT';
