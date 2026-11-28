import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// npx prisma <command> --config apps/conversation-service/prisma.config.ts
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.CONVERSATION_DATABASE_URL ?? '' },
});
