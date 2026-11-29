import { Controller } from '@nestjs/common';
import {
  ConversationResponse,
  ConversationServiceController,
  ConversationServiceControllerMethods,
  CreateConversationRequest,
  DeleteConversationRequest,
  DeleteConversationResponse,
  GetConversationRequest,
  ListConversationsRequest,
  ListConversationsResponse,
  UpdateConversationRequest,
} from 'src/app/common-proto/messages/domain_conversation/conversation/conversation_service';
import { BaseGrpcController } from 'src/app/common/controllers/base-grpc.controller';
import { CreateConversationDto } from '../dto/create-conversation.dto';
import { DeleteConversationDto } from '../dto/delete-conversation.dto';
import { GetConversationDto } from '../dto/get-conversation.dto';
import { ListConversationsDto } from '../dto/list-conversations.dto';
import { UpdateConversationDto } from '../dto/update-conversation.dto';
import { IConversationService } from '../interfaces/conversation-service.interface';

@Controller()
@ConversationServiceControllerMethods()
export class ConversationGrpcController
  extends BaseGrpcController
  implements ConversationServiceController
{
  constructor(private readonly conversationService: IConversationService) {
    super();
  }

  async createConversation(
    request: CreateConversationRequest,
  ): Promise<ConversationResponse> {
    const dto = await this.validateAndTransform(CreateConversationDto, request);
    return this.conversationService.CreateConversation(dto);
  }

  async getConversation(
    request: GetConversationRequest,
  ): Promise<ConversationResponse> {
    const dto = await this.validateAndTransform(GetConversationDto, request);
    return this.conversationService.GetConversation(dto);
  }

  async listConversations(
    request: ListConversationsRequest,
  ): Promise<ListConversationsResponse> {
    const dto = await this.validateAndTransform(ListConversationsDto, request);
    return this.conversationService.ListConversations(dto);
  }

  async updateConversation(
    request: UpdateConversationRequest,
  ): Promise<ConversationResponse> {
    const dto = await this.validateAndTransform(UpdateConversationDto, request);
    return this.conversationService.UpdateConversation(dto);
  }

  async deleteConversation(
    request: DeleteConversationRequest,
  ): Promise<DeleteConversationResponse> {
    const dto = await this.validateAndTransform(DeleteConversationDto, request);
    return this.conversationService.DeleteConversation(dto);
  }
}
