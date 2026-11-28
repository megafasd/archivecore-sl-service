import { Controller } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  HealthReply,
  HealthServiceController,
  HealthServiceControllerMethods,
} from '../generated/rag';

@Controller()
@HealthServiceControllerMethods()
export class HealthController implements HealthServiceController {
  constructor(private readonly db: DataSource) {}

  async check(): Promise<HealthReply> {
    try {
      const rows: { extversion: string }[] = await this.db.query(
        `SELECT extversion FROM pg_extension WHERE extname = 'vector'`,
      );
      return { database: true, pgvectorVersion: rows[0]?.extversion ?? '' };
    } catch {
      return { database: false, pgvectorVersion: '' };
    }
  }
}
