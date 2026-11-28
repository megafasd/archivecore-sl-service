import { Controller } from '@nestjs/common';
import {
  HealthReply,
  HealthServiceController,
  HealthServiceControllerMethods,
} from '@app/contracts/conversation';
import { PrismaService } from './prisma.service';

@Controller()
@HealthServiceControllerMethods()
export class HealthController implements HealthServiceController {
  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthReply> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { database: true };
    } catch {
      return { database: false };
    }
  }
}
