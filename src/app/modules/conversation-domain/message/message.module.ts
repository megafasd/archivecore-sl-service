import { Module } from '@nestjs/common';
import { ConversationModule } from '../conversation/conversation.module';
import { MessageGrpcController } from './domain/controllers/message.grpc.controller';
import { IMessageRepository } from './domain/interfaces/message-repository.interface';
import { IMessageService } from './domain/interfaces/message-service.interface';
import { MessageRepository } from './domain/repositories/message.repository';
import { MessageService } from './domain/services/message.service';

@Module({
  imports: [ConversationModule],
  controllers: [MessageGrpcController],
  providers: [
    { provide: IMessageRepository, useClass: MessageRepository },
    { provide: IMessageService, useClass: MessageService },
  ],
  exports: [IMessageService],
})
export class MessageModule {}
