import {
  IsArray,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

/** Longest wording an override may hold: a correction is a phrase, not a passage. */
export const MAX_OVERRIDE_LENGTH = 2000;

export class CreateChunkOverrideDto {
  @IsUUID()
  chunkId: string;

  @IsUUID()
  conversationId: string;

  /** Wording in the chunk, as stored. */
  @IsString()
  @MinLength(1, { message: 'before must not be empty' })
  @MaxLength(MAX_OVERRIDE_LENGTH)
  before: string;

  /** How this conversation reads it; empty drops the words. */
  @IsString()
  @MaxLength(MAX_OVERRIDE_LENGTH)
  after = '';
}

export class ListChunkOverridesDto {
  @IsUUID()
  conversationId: string;

  @IsArray()
  @IsUUID('all', { each: true })
  chunkIds: string[] = [];
}

export class DeleteChunkOverrideDto {
  @IsUUID()
  id: string;

  @IsUUID()
  conversationId: string;
}
