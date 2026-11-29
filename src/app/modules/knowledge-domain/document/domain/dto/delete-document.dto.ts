import { IsUUID } from 'class-validator';

export class DeleteDocumentDto {
  @IsUUID()
  id: string;
}
