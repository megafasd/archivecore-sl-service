import './tracing';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { setupMicroservices } from './common/bootstrap/microservices.setup';

/**
 * service-layer: documents, chunks, hybrid vector search, conversations and
 * messages over gRPC, backed by Postgres (pgvector). Listens on the Redis
 * event bus. No HTTP server.
 */
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  await setupMicroservices(app);
  await app.init();
  Logger.log('ready', 'service-layer');
}

void bootstrap();
