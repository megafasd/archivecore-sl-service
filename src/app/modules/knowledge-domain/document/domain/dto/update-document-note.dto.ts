import { Transform } from 'class-transformer';
import { IsString, IsUUID, MaxLength } from 'class-validator';
import { MAX_NOTE_LENGTH } from '../constants/document.constants';

export class UpdateDocumentNoteDto {
  @IsUUID()
  id: string;

  /** Empty clears the note. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : '',
  )
  @IsString()
  @MaxLength(MAX_NOTE_LENGTH)
  note = '';
}
