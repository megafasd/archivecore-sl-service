import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  DOCUMENT_MODALITIES,
  DOCUMENT_SCOPES,
} from '../constants/document.constants';

export class CreateDocumentDto {
  @IsString()
  @MinLength(1)
  filename: string;

  @IsString()
  mime: string;

  @IsIn(DOCUMENT_MODALITIES)
  modality: string;

  @IsIn(DOCUMENT_SCOPES)
  scope: string;

  /** Required for conversation attachments, ignored for library documents. */
  @ValidateIf((o: CreateDocumentDto) => o.scope === 'conversation')
  @IsUUID()
  conversationId: string;

  @IsInt()
  @Min(0)
  sizeBytes = 0;
}
