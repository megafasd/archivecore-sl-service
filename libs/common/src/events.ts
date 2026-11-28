import { Inject, Injectable, Logger } from '@nestjs/common';
import { ClientProxy, Transport } from '@nestjs/microservices';
import { lastValueFrom } from 'rxjs';

/**
 * Domain events on the Redis bus. Every service that cares subscribes; the
 * publisher does not know who they are. Payload shapes are duplicated in the
 * business-layer repo (libs/common/src/events.ts) and must stay in sync.
 */
export const EVENTS = {
  /** conversation-service -> knowledge-service deletes the chat's attachments. */
  conversationDeleted: 'conversation.deleted',
  /** knowledge-service -> api-gateway removes files, ingestion-worker cancels the job. */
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

export const redisOptions = () => ({
  host: process.env.REDIS_HOST ?? 'localhost',
  port: Number(process.env.REDIS_PORT ?? 6379),
});

/** Registers the Redis client used by EventBus. */
export const eventBusClient = {
  name: EVENT_BUS_CLIENT,
  transport: Transport.REDIS as const,
  options: redisOptions(),
};

@Injectable()
export class EventBus {
  private readonly logger = new Logger(EventBus.name);

  constructor(@Inject(EVENT_BUS_CLIENT) private readonly client: ClientProxy) {}

  /** Publishes and waits for Redis to accept it. Failures are logged, not thrown. */
  async publish(event: string, payload: object): Promise<void> {
    try {
      await lastValueFrom(this.client.emit(event, payload), {
        defaultValue: undefined,
      });
    } catch (e) {
      this.logger.error(`could not publish ${event}: ${(e as Error).message}`);
    }
  }
}
