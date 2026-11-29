import { GrpcOptions, Transport } from '@nestjs/microservices';
import { HEALTHCHECK_PACKAGE_NAME } from 'src/app/common-proto/messages/health/grpc-health-check';
import { CONVERSATION_SERVICE_API_PACKAGE_NAME } from 'src/app/common-proto/messages/domain_conversation/conversation_service';
import { KNOWLEDGE_SERVICE_API_PACKAGE_NAME } from 'src/app/common-proto/messages/domain_knowledge/knowledge_service';
import { getProtoPath } from '../utils/proto-path.util';

/** Every package this service serves, with the proto file that declares it. */
export const SERVICE_PACKAGES: { package: string; protoPath: string }[] = [
  {
    package: HEALTHCHECK_PACKAGE_NAME,
    protoPath: 'health/grpc-health-check.proto',
  },
  {
    package: KNOWLEDGE_SERVICE_API_PACKAGE_NAME,
    protoPath: 'domain_knowledge/knowledge_service.proto',
  },
  {
    package: CONVERSATION_SERVICE_API_PACKAGE_NAME,
    protoPath: 'domain_conversation/conversation_service.proto',
  },
];

/** Batches of 1024-dim embeddings exceed gRPC's 4 MB default. */
export const GRPC_MAX_MESSAGE = 64 * 1024 * 1024;

/**
 * gRPC server options. The loader options must match the ts-proto settings in
 * common-proto: camelCase fields, int64 as number, enums as their names.
 */
export function grpcOptions(): GrpcOptions {
  return {
    transport: Transport.GRPC,
    options: {
      package: SERVICE_PACKAGES.map((p) => p.package),
      protoPath: SERVICE_PACKAGES.map((p) => getProtoPath(p.protoPath)),
      url: process.env.GRPC_URL ?? '0.0.0.0:50051',
      loader: {
        keepCase: false,
        longs: Number,
        enums: String,
        defaults: true,
        includeDirs: [getProtoPath('')],
      },
      maxReceiveMessageLength: GRPC_MAX_MESSAGE,
      maxSendMessageLength: GRPC_MAX_MESSAGE,
    },
  };
}
