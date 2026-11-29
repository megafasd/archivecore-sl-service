import { Transform } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { emptyToUndefined } from 'src/app/common/utils/proto-defaults.util';

/** Most hits one search returns. */
export const MAX_TOP_K = 50;

export class SearchChunksDto {
  @IsArray()
  @IsNumber({}, { each: true })
  embedding: number[] = [];

  @IsString()
  queryText = '';

  /** Conversation attachments are searched only for this conversation. */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsUUID()
  conversationId?: string;

  /** 0 = the default (8). */
  @IsInt()
  @Min(0)
  @Max(MAX_TOP_K)
  topK = 0;

  /** Search only these documents; empty = everything in scope. */
  @IsArray()
  @IsUUID('all', { each: true })
  documentIds: string[] = [];
}
