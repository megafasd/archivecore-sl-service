import { status } from '@grpc/grpc-js';
import { RpcException } from '@nestjs/microservices';

export const notFound = (what: string, id: string) =>
  new RpcException({
    code: status.NOT_FOUND,
    message: `${what} ${id} not found`,
  });

export const invalid = (message: string) =>
  new RpcException({ code: status.INVALID_ARGUMENT, message });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Rejects malformed ids before they reach Postgres (which would raise a 22P02 error). */
export function assertUuid(id: string, field = 'id'): void {
  if (!UUID.test(id)) throw invalid(`${field} must be a UUID`);
}
