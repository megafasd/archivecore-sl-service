import { IsUUID } from 'class-validator';
import { PageQueryDto } from 'src/app/common/dtos/page-query.dto';

export class ListMessagesDto extends PageQueryDto {
  @IsUUID()
  conversationId: string;
}
