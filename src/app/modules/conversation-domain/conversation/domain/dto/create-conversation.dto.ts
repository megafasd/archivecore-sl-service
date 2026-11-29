import { Transform } from 'class-transformer';
import { IsString } from 'class-validator';

export class CreateConversationDto {
  /** Empty becomes "New chat". */
  @Transform(
    ({ value }: { value: unknown }) =>
      (typeof value === 'string' ? value.trim() : '') || 'New chat',
  )
  @IsString()
  title = 'New chat';
}
