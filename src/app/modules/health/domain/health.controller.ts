import { Controller, Logger } from '@nestjs/common';
import {
  HealthCheckResponse,
  HealthCheckResponse_ServingStatus,
  HealthCheckServiceController,
  HealthCheckServiceControllerMethods,
} from 'src/app/common-proto/messages/health/grpc-health-check';
import { PrismaService } from 'src/app/common/services/prisma.service';

/** SERVING when the database answers and has pgvector installed. */
@Controller()
@HealthCheckServiceControllerMethods()
export class HealthController implements HealthCheckServiceController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthCheckResponse> {
    try {
      const rows = await this.prisma.$queryRaw<{ extversion: string }[]>`
        SELECT extversion FROM pg_extension WHERE extname = 'vector'`;
      if (!rows[0]) {
        this.logger.warn('pgvector extension is not installed');
        return { status: HealthCheckResponse_ServingStatus.NOT_SERVING };
      }
      return { status: HealthCheckResponse_ServingStatus.SERVING };
    } catch (e) {
      this.logger.warn(`database unreachable: ${(e as Error).message}`);
      return { status: HealthCheckResponse_ServingStatus.NOT_SERVING };
    }
  }
}
