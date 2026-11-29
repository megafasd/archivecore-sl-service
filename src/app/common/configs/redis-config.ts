import { RedisOptions, Transport } from '@nestjs/microservices';

/** Connection to the Redis event bus shared with the business layer. */
export const redisConnection = () => ({
  host: process.env.REDIS_HOST ?? 'localhost',
  port: Number(process.env.REDIS_PORT ?? 6379),
});

export const redisOptions = (): RedisOptions => ({
  transport: Transport.REDIS,
  options: redisConnection(),
});
