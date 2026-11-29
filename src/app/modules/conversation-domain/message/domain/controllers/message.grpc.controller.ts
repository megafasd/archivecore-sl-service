import { Controller } from '@nestjs/common';
import {
  CreateMessageRequest,
  ListMessagesRequest,
  ListMessagesResponse,
  MessageResponse,
  MessageServiceController,
  MessageServiceControllerMethods,
} from 'src/app/common-proto/messages/domain_conversation/message/message_service';
import { BaseGrpcController } from 'src/app/common/controllers/base-grpc.controller';
import { CreateMessageDto } from '../dto/create-message.dto';
import { ListMessagesDto } from '../dto/list-messages.dto';
import { IMessageService } from '../interfaces/message-service.interface';

@Controller()
@MessageServiceControllerMethods()
export class MessageGrpcController
  extends BaseGrpcController
  implements MessageServiceController
{
  constructor(private readonly messageService: IMessageService) {
    super();
  }

  async createMessage(request: CreateMessageRequest): Promise<MessageResponse> {
    const dto = await this.validateAndTransform(CreateMessageDto, request);
    return this.messageService.CreateMessage({
      ...dto,
      citationsJson: dto.citationsJson ?? '',
      attachmentsJson: dto.attachmentsJson ?? '',
      personality: dto.personality ?? '',
    });
  }

  async listMessages(
    request: ListMessagesRequest,
  ): Promise<ListMessagesResponse> {
    const dto = await this.validateAndTransform(ListMessagesDto, request);
    return this.messageService.ListMessages(dto);
  }
}
