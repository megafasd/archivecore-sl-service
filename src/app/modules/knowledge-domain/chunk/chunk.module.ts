import { Module } from '@nestjs/common';
import { ChunkGrpcController } from './domain/controllers/chunk.grpc.controller';
import { IChunkRepository } from './domain/interfaces/chunk-repository.interface';
import { IChunkService } from './domain/interfaces/chunk-service.interface';
import { ChunkRepository } from './domain/repositories/chunk.repository';
import { ChunkService } from './domain/services/chunk.service';

@Module({
  controllers: [ChunkGrpcController],
  providers: [
    { provide: IChunkRepository, useClass: ChunkRepository },
    { provide: IChunkService, useClass: ChunkService },
  ],
  exports: [IChunkService],
})
export class ChunkModule {}
