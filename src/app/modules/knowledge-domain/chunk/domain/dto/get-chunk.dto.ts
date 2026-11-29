import { IsUUID } from 'class-validator';

export class GetChunkDto {
  @IsUUID()
  id: string;
}
