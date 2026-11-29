import { IsUUID } from 'class-validator';

export class GetConversationDto {
  @IsUUID()
  id: string;
}
