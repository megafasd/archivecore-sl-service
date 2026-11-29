import { IsUUID } from 'class-validator';
import { PageQueryDto } from 'src/app/common/dtos/page-query.dto';

export class ListChunksDto extends PageQueryDto {
  @IsUUID()
  documentId: string;
}
