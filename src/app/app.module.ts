import { Module } from '@nestjs/common';
import { CommonModule } from './common/common.module';
import { ConversationModule } from './modules/conversation-domain/conversation/conversation.module';
import { MessageModule } from './modules/conversation-domain/message/message.module';
import { HealthModule } from './modules/health/health.module';
import { ChunkModule } from './modules/knowledge-domain/chunk/chunk.module';
import { DocumentModule } from './modules/knowledge-domain/document/document.module';

@Module({
  imports: [
    CommonModule,
    HealthModule,
    DocumentModule,
    ChunkModule,
    ConversationModule,
    MessageModule,
  ],
})
export class AppModule {}
