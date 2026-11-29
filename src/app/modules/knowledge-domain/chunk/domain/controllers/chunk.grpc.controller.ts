import { Controller } from '@nestjs/common';
import {
  ChunkResponse,
  ChunkServiceController,
  ChunkServiceControllerMethods,
  CreateChunksRequest,
  CreateChunksResponse,
  GetChunkRequest,
  ListChunksRequest,
  ListChunksResponse,
  SearchChunksRequest,
  SearchChunksResponse,
  UpdateChunkRequest,
} from 'src/app/common-proto/messages/domain_knowledge/chunk/chunk_service';
import { BaseGrpcController } from 'src/app/common/controllers/base-grpc.controller';
import { CreateChunksDto } from '../dto/create-chunks.dto';
import { GetChunkDto } from '../dto/get-chunk.dto';
import { ListChunksDto } from '../dto/list-chunks.dto';
import { SearchChunksDto } from '../dto/search-chunks.dto';
import { UpdateChunkDto } from '../dto/update-chunk.dto';
import { IChunkService } from '../interfaces/chunk-service.interface';

@Controller()
@ChunkServiceControllerMethods()
export class ChunkGrpcController
  extends BaseGrpcController
  implements ChunkServiceController
{
  constructor(private readonly chunkService: IChunkService) {
    super();
  }

  async createChunks(
    request: CreateChunksRequest,
  ): Promise<CreateChunksResponse> {
    const dto = await this.validateAndTransform(CreateChunksDto, request);
    return this.chunkService.CreateChunks(dto);
  }

  async getChunk(request: GetChunkRequest): Promise<ChunkResponse> {
    const dto = await this.validateAndTransform(GetChunkDto, request);
    return this.chunkService.GetChunk(dto);
  }

  async listChunks(request: ListChunksRequest): Promise<ListChunksResponse> {
    const dto = await this.validateAndTransform(ListChunksDto, request);
    return this.chunkService.ListChunks(dto);
  }

  async searchChunks(
    request: SearchChunksRequest,
  ): Promise<SearchChunksResponse> {
    const dto = await this.validateAndTransform(SearchChunksDto, request);
    return this.chunkService.SearchChunks({
      ...dto,
      conversationId: dto.conversationId ?? '',
    });
  }

  async updateChunk(request: UpdateChunkRequest): Promise<ChunkResponse> {
    const dto = await this.validateAndTransform(UpdateChunkDto, request);
    return this.chunkService.UpdateChunk(dto);
  }
}
