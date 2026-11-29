import { status } from '@grpc/grpc-js';
import { RpcException } from '@nestjs/microservices';
import { ClassConstructor, plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

export abstract class BaseGrpcController {
  /**
   * Validates a gRPC request against a DTO class and returns the DTO instance.
   * Throws INVALID_ARGUMENT listing every failed constraint.
   */
  protected async validateAndTransform<T extends object>(
    dtoClass: ClassConstructor<T>,
    data: object,
  ): Promise<T> {
    const dto = plainToInstance(dtoClass, data);
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: false,
    });
    if (errors.length > 0) {
      const messages = errors
        .map((e) => {
          const constraints = e.constraints
            ? Object.values(e.constraints).join(', ')
            : 'unknown error';
          return `${e.property}: ${constraints}`;
        })
        .join('; ');
      throw new RpcException({
        code: status.INVALID_ARGUMENT,
        message: `Validation failed: ${messages}`,
      });
    }
    return dto;
  }
}
