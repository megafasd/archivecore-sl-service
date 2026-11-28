import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Initial schema. Vector and full-text columns are written in raw SQL
 * because TypeORM has no pgvector column type.
 */
export class Init1764316800000 implements MigrationInterface {
  name = 'Init1764316800000';

  async up(q: QueryRunner): Promise<void> {
    const dim = Number(process.env.EMBED_DIM ?? 1024);

    await q.query(`CREATE EXTENSION IF NOT EXISTS vector`);

    await q.query(`
      CREATE TABLE conversations (
        id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        title       text NOT NULL,
        created_at  timestamptz NOT NULL DEFAULT now()
      )`);

    await q.query(`
      CREATE TABLE documents (
        id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        filename         text NOT NULL,
        mime             text NOT NULL,
        modality         text NOT NULL CHECK (modality IN ('text', 'audio', 'video')),
        scope            text NOT NULL CHECK (scope IN ('library', 'conversation')),
        conversation_id  uuid REFERENCES conversations(id) ON DELETE CASCADE,
        status           text NOT NULL DEFAULT 'queued',
        error            text NOT NULL DEFAULT '',
        duration_ms      bigint,
        size_bytes       bigint NOT NULL DEFAULT 0,
        created_at       timestamptz NOT NULL DEFAULT now(),
        CHECK ((scope = 'conversation') = (conversation_id IS NOT NULL))
      )`);
    await q.query(
      `CREATE INDEX documents_conversation_idx ON documents (conversation_id)`,
    );

    await q.query(`
      CREATE TABLE chunks (
        id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        document_id  uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
        chunk_index  int NOT NULL,
        content      text NOT NULL,
        token_count  int NOT NULL,
        start_ms     bigint,
        end_ms       bigint,
        frame_path   text,
        embedding    vector(${dim}) NOT NULL,
        tsv          tsvector GENERATED ALWAYS AS (to_tsvector('english', content)) STORED,
        UNIQUE (document_id, chunk_index)
      )`);
    await q.query(
      `CREATE INDEX chunks_embedding_hnsw ON chunks USING hnsw (embedding vector_cosine_ops)`,
    );
    await q.query(`CREATE INDEX chunks_tsv_gin ON chunks USING gin (tsv)`);

    await q.query(`
      CREATE TABLE messages (
        id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        conversation_id    uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        role               text NOT NULL CHECK (role IN ('user', 'assistant')),
        content            text NOT NULL,
        citations          jsonb NOT NULL DEFAULT '[]',
        prompt_tokens      int NOT NULL DEFAULT 0,
        completion_tokens  int NOT NULL DEFAULT 0,
        created_at         timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(
      `CREATE INDEX messages_conversation_idx ON messages (conversation_id, created_at)`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE messages`);
    await q.query(`DROP TABLE chunks`);
    await q.query(`DROP TABLE documents`);
    await q.query(`DROP TABLE conversations`);
  }
}
