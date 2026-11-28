import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { join } from 'node:path';
import { AppModule } from './app.module';
import { RAG_V1_PACKAGE_NAME } from './generated/rag';

async function bootstrap() {
  const url = `0.0.0.0:${process.env.GRPC_PORT ?? 50051}`;
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AppModule,
    {
      transport: Transport.GRPC,
      options: {
        package: RAG_V1_PACKAGE_NAME,
        protoPath: join(__dirname, '..', 'proto', 'rag.proto'),
        url,
        // Must match the ts-proto options (camelCase fields, int64 as number).
        loader: {
          keepCase: false,
          longs: Number,
          enums: String,
          defaults: true,
        },
        // Batches of 1024-dim embeddings exceed the 4 MB default.
        maxReceiveMessageLength: 64 * 1024 * 1024,
        maxSendMessageLength: 64 * 1024 * 1024,
      },
    },
  );
  await app.listen();
  Logger.log(`gRPC listening on ${url}`, 'Bootstrap');
}

void bootstrap();
