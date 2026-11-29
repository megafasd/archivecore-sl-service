import { IsUUID } from 'class-validator';

export class DeleteConversationDto {
  @IsUUID()
  id: string;
}
