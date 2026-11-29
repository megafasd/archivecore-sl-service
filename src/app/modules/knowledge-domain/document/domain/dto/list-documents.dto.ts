import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { PageQueryDto } from 'src/app/common/dtos/page-query.dto';
import { emptyToUndefined } from 'src/app/common/utils/proto-defaults.util';
import { DOCUMENT_SCOPES } from '../constants/document.constants';

export class ListDocumentsDto extends PageQueryDto {
  /** Unset = any scope. */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsIn(DOCUMENT_SCOPES)
  scope?: string;

  /** Unset = any conversation. */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsUUID()
  conversationId?: string;
}
