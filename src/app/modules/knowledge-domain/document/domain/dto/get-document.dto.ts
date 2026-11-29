import { IsUUID } from 'class-validator';

export class GetDocumentDto {
  @IsUUID()
  id: string;
}
