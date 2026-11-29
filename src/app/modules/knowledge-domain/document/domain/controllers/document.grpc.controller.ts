import { Controller } from '@nestjs/common';
import {
  CreateDocumentRequest,
  DeleteDocumentRequest,
  DeleteDocumentResponse,
  DocumentResponse,
  DocumentServiceController,
  DocumentServiceControllerMethods,
  GetDocumentRequest,
  ListDocumentsRequest,
  ListDocumentsResponse,
  UpdateDocumentNoteRequest,
  UpdateDocumentStatusRequest,
} from 'src/app/common-proto/messages/domain_knowledge/document/document_service';
import { BaseGrpcController } from 'src/app/common/controllers/base-grpc.controller';
import { CreateDocumentDto } from '../dto/create-document.dto';
import { DeleteDocumentDto } from '../dto/delete-document.dto';
import { GetDocumentDto } from '../dto/get-document.dto';
import { ListDocumentsDto } from '../dto/list-documents.dto';
import { UpdateDocumentNoteDto } from '../dto/update-document-note.dto';
import { UpdateDocumentStatusDto } from '../dto/update-document-status.dto';
import { IDocumentService } from '../interfaces/document-service.interface';

@Controller()
@DocumentServiceControllerMethods()
export class DocumentGrpcController
  extends BaseGrpcController
  implements DocumentServiceController
{
  constructor(private readonly documentService: IDocumentService) {
    super();
  }

  async createDocument(
    request: CreateDocumentRequest,
  ): Promise<DocumentResponse> {
    const dto = await this.validateAndTransform(CreateDocumentDto, request);
    return this.documentService.CreateDocument(dto);
  }

  async getDocument(request: GetDocumentRequest): Promise<DocumentResponse> {
    const dto = await this.validateAndTransform(GetDocumentDto, request);
    return this.documentService.GetDocument(dto);
  }

  async listDocuments(
    request: ListDocumentsRequest,
  ): Promise<ListDocumentsResponse> {
    const dto = await this.validateAndTransform(ListDocumentsDto, request);
    return this.documentService.ListDocuments(dto as ListDocumentsRequest);
  }

  async updateDocumentStatus(
    request: UpdateDocumentStatusRequest,
  ): Promise<DocumentResponse> {
    const dto = await this.validateAndTransform(
      UpdateDocumentStatusDto,
      request,
    );
    return this.documentService.UpdateDocumentStatus(dto);
  }

  async updateDocumentNote(
    request: UpdateDocumentNoteRequest,
  ): Promise<DocumentResponse> {
    const dto = await this.validateAndTransform(UpdateDocumentNoteDto, request);
    return this.documentService.UpdateDocumentNote(dto);
  }

  async deleteDocument(
    request: DeleteDocumentRequest,
  ): Promise<DeleteDocumentResponse> {
    const dto = await this.validateAndTransform(DeleteDocumentDto, request);
    return this.documentService.DeleteDocument(dto);
  }
}
