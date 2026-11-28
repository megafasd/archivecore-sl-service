import { GrpcOptions, Transport } from '@nestjs/microservices';
import { join } from 'node:path';

/**
 * gRPC server options shared by the data services. The loader options must
 * match the ts-proto settings: camelCase fields, int64 as number.
 */
export function grpcServerOptions(
  pkg: string,
  protoFile: string,
  port: number,
): GrpcOptions {
  return {
    transport: Transport.GRPC,
    options: {
      package: pkg,
      protoPath: join(process.cwd(), 'common-proto', 'proto', protoFile),
      url: `0.0.0.0:${port}`,
      loader: { keepCase: false, longs: Number, enums: String, defaults: true },
      // Batches of 1024-dim embeddings exceed the 4 MB default.
      maxReceiveMessageLength: 64 * 1024 * 1024,
      maxSendMessageLength: 64 * 1024 * 1024,
    },
  };
}
