import { INestApplication, Logger } from '@nestjs/common';
import { grpcOptions } from '../configs/grpc-config';
import { redisOptions } from '../configs/redis-config';

/** Connects the gRPC server and the Redis event-bus listener, then starts both. */
export async function setupMicroservices(app: INestApplication): Promise<void> {
  const grpc = grpcOptions();
  app.connectMicroservice(grpc);
  app.connectMicroservice(redisOptions());
  await app.startAllMicroservices();
  Logger.log(`gRPC on ${grpc.options.url}, events on Redis`, 'Microservices');
}
