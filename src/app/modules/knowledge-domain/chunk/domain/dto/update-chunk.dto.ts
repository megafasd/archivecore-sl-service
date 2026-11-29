import { Transform } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNumber,
  IsString,
  IsUUID,
  Min,
  MinLength,
} from 'class-validator';

export class UpdateChunkDto {
  @IsUUID()
  id: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : '',
  )
  @IsString()
  @MinLength(1, { message: 'content must not be empty' })
  content: string;

  @IsInt()
  @Min(0)
  tokenCount = 0;

  /** Embedding of the new content, computed by the caller. */
  @IsArray()
  @IsNumber({}, { each: true })
  embedding: number[] = [];

  /** Update only while the content is still exactly this; empty skips the check. */
  @IsString()
  expectedContent = '';
}
