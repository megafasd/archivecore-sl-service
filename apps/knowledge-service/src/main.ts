import 'dotenv/config';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Transport } from '@nestjs/microservices';
import { grpcServerOptions, redisOptions } from '@app/common';
import { RAG_KNOWLEDGE_V1_PACKAGE_NAME } from '@app/contracts/knowledge';
import { KnowledgeModule } from './app.module';

/**
 * knowledge-service: documents, chunks and hybrid vector search over rag_knowledge.
 * Serves gRPC for the business layer and listens on the Redis event bus.
 */
async function bootstrap() {
  const port = Number(process.env.KNOWLEDGE_GRPC_PORT ?? 50051);
  const app = await NestFactory.create(KnowledgeModule);
  app.connectMicroservice(
    grpcServerOptions(RAG_KNOWLEDGE_V1_PACKAGE_NAME, 'knowledge.proto', port),
  );
  app.connectMicroservice({
    transport: Transport.REDIS,
    options: redisOptions(),
  });
  app.enableShutdownHooks();
  await app.startAllMicroservices();
  await app.init();
  Logger.log(`gRPC on :${port}, events on Redis`, 'knowledge-service');
}

void bootstrap();
