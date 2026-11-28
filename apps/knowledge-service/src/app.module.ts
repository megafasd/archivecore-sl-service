import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ClientsModule } from '@nestjs/microservices';
import { EventBus, eventBusClient } from '@app/common';
import { ChunksController } from './chunks.controller';
import { ChunksRepository } from './chunks.repository';
import { ConversationEventsController } from './conversation-events.controller';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { HealthController } from './health.controller';
import { PrismaService } from './prisma.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ClientsModule.register([eventBusClient]),
  ],
  controllers: [
    HealthController,
    DocumentsController,
    ChunksController,
    ConversationEventsController,
  ],
  providers: [PrismaService, ChunksRepository, DocumentsService, EventBus],
})
export class KnowledgeModule {}
