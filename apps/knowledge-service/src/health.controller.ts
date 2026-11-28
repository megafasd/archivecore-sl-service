import { Controller } from '@nestjs/common';
import {
  HealthReply,
  HealthServiceController,
  HealthServiceControllerMethods,
} from '@app/contracts/knowledge';
import { PrismaService } from './prisma.service';

@Controller()
@HealthServiceControllerMethods()
export class HealthController implements HealthServiceController {
  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthReply> {
    try {
      const rows = await this.prisma.$queryRaw<{ extversion: string }[]>`
        SELECT extversion FROM pg_extension WHERE extname = 'vector'`;
      return { database: true, pgvectorVersion: rows[0]?.extversion ?? '' };
    } catch {
      return { database: false, pgvectorVersion: '' };
    }
  }
}
