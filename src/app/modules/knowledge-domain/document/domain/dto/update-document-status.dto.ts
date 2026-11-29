import { IsIn, IsInt, IsString, IsUUID, Min } from 'class-validator';
import { DOCUMENT_STATUSES } from '../constants/document.constants';

export class UpdateDocumentStatusDto {
  @IsUUID()
  id: string;

  @IsIn(DOCUMENT_STATUSES)
  status: string;

  @IsString()
  error = '';

  /** Only applied when > 0. */
  @IsInt()
  @Min(0)
  durationMs = 0;
}
