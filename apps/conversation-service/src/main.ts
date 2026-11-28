import 'dotenv/config';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { grpcServerOptions } from '@app/common';
import { RAG_CONVERSATION_V1_PACKAGE_NAME } from '@app/contracts/conversation';
import { ConversationModule } from './app.module';

/**
 * conversation-service: chats and messages over rag_conversation.
 * Serves gRPC; publishes conversation.deleted on the Redis event bus.
 */
async function bootstrap() {
  const port = Number(process.env.CONVERSATION_GRPC_PORT ?? 50052);
  const app = await NestFactory.createMicroservice(
    ConversationModule,
    grpcServerOptions(
      RAG_CONVERSATION_V1_PACKAGE_NAME,
      'conversation.proto',
      port,
    ),
  );
  app.enableShutdownHooks();
  await app.listen();
  Logger.log(`gRPC on :${port}`, 'conversation-service');
}

void bootstrap();
