import { DataSourceOptions } from 'typeorm';
import { ConversationEntity, DocumentEntity, MessageEntity } from './entities';
import { Init1764316800000 } from './migrations/1764316800000-init';

export function typeOrmOptions(env: NodeJS.ProcessEnv): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.DB_HOST ?? 'localhost',
    port: Number(env.DB_PORT ?? 5432),
    username: env.DB_USER ?? 'rag',
    password: env.DB_PASSWORD ?? 'rag',
    database: env.DB_NAME ?? 'rag',
    entities: [ConversationEntity, DocumentEntity, MessageEntity],
    migrations: [Init1764316800000],
    migrationsRun: true,
    synchronize: false,
  };
}
