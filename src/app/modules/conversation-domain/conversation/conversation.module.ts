import { Module } from '@nestjs/common';
import { ConversationGrpcController } from './domain/controllers/conversation.grpc.controller';
import { IConversationRepository } from './domain/interfaces/conversation-repository.interface';
import { IConversationService } from './domain/interfaces/conversation-service.interface';
import { ConversationRepository } from './domain/repositories/conversation.repository';
import { ConversationService } from './domain/services/conversation.service';

@Module({
  controllers: [ConversationGrpcController],
  providers: [
    { provide: IConversationRepository, useClass: ConversationRepository },
    { provide: IConversationService, useClass: ConversationService },
  ],
  exports: [IConversationService],
})
export class ConversationModule {}
