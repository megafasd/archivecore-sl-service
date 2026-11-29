import { RedisOptions, Transport } from '@nestjs/microservices';

/** Connection to the Redis event bus shared with the business layer. */
export const redisConnection = () => ({
  host: process.env.REDIS_HOST ?? 'localhost',
  port: Number(process.env.REDIS_PORT ?? 6379),
});

/**
 * Keep reconnecting after Redis goes away (a restart, a recreated
 * container). Without retryAttempts, Nest's Redis transport gives up on the
 * first disconnect and this service silently stops receiving events such as
 * conversation.deleted until it is restarted.
 */
export const REDIS_RETRY = {
  retryAttempts: Number.MAX_SAFE_INTEGER,
  retryDelay: 2000,
};

export const redisOptions = (): RedisOptions => ({
  transport: Transport.REDIS,
  options: { ...redisConnection(), ...REDIS_RETRY },
});
