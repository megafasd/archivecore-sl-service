import { status } from '@grpc/grpc-js';
import { RpcException } from '@nestjs/microservices';

export const notFound = (what: string, id: string) =>
  new RpcException({
    code: status.NOT_FOUND,
    message: `${what} ${id} not found`,
  });

export const invalid = (message: string) =>
  new RpcException({ code: status.INVALID_ARGUMENT, message });

/** The target changed since the caller read it (a compare-and-set failed). */
export const conflict = (message: string) =>
  new RpcException({ code: status.ABORTED, message });

/** Prisma's "record to update/delete does not exist" error code. */
export const isRecordNotFound = (e: unknown) =>
  (e as { code?: string }).code === 'P2025';
