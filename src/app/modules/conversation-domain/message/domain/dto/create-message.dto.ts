import {
  IsIn,
  IsInt,
  IsJSON,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { emptyToUndefined } from 'src/app/common/utils/proto-defaults.util';

export const MESSAGE_ROLES = ['user', 'assistant'];

export class CreateMessageDto {
  @IsUUID()
  conversationId: string;

  @IsIn(MESSAGE_ROLES)
  role: string;

  @IsString()
  content: string;

  /** JSON array, opaque to this service; unset = []. */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsJSON()
  citationsJson?: string;

  /** JSON array, opaque to this service; unset = []. */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsJSON()
  attachmentsJson?: string;

  /** The personality that wrote an assistant answer; unset = 'neutral'. */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(32)
  personality?: string;

  @IsInt()
  @Min(0)
  promptTokens = 0;

  @IsInt()
  @Min(0)
  completionTokens = 0;
}
