import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChunksController } from './chunks/chunks.controller';
import { ChunksRepository } from './chunks/chunks.repository';
import { ConversationsController } from './conversations/conversations.controller';
import { DocumentsController } from './documents/documents.controller';
import {
  ConversationEntity,
  DocumentEntity,
  MessageEntity,
} from './database/entities';
import { typeOrmOptions } from './database/typeorm.config';
import { HealthController } from './health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      useFactory: () => typeOrmOptions(process.env),
    }),
    TypeOrmModule.forFeature([
      ConversationEntity,
      DocumentEntity,
      MessageEntity,
    ]),
  ],
  controllers: [
    HealthController,
    DocumentsController,
    ChunksController,
    ConversationsController,
  ],
  providers: [ChunksRepository],
})
export class AppModule {}
