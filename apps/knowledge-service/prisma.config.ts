import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// npx prisma <command> --config apps/knowledge-service/prisma.config.ts
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.KNOWLEDGE_DATABASE_URL ?? '' },
});
