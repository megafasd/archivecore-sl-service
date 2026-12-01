import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// The database schema is owned by ../archivecore-db-schema (Liquibase). This service only
// introspects it (`npm run prisma:pull`) and generates the client (`npm run prisma:generate`).
// prisma/migrations holds only the lock file: never run `prisma migrate` here.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
