# service-layer

The data microservices of the RAG chatbot. A Nest monorepo with two gRPC services; each owns its own PostgreSQL database through **Prisma**. Neither makes AI calls: embeddings arrive already computed from the business layer.

| App | Port | Database | Owns |
|---|---|---|---|
| [`knowledge-service`](apps/knowledge-service) | 50051 | `rag_knowledge` (pgvector) | documents, chunks, vectors, hybrid search |
| [`conversation-service`](apps/conversation-service) | 50052 | `rag_conversation` | conversations, messages |

Shared code: [`libs/common`](libs/common/src) (gRPC options, RPC errors, the Redis event bus), [`libs/search`](libs/search/src) (Reciprocal Rank Fusion). The gRPC contracts come from the [`common-proto`](common-proto) submodule.

## Contracts

The `.proto` files and the TypeScript generated from them live in [`common-proto`](../common-proto), a git submodule mounted at `common-proto/`. Code imports the generated types as `@app/contracts/<name>` (a tsconfig path to `common-proto/ts`); the services load `common-proto/proto/*.proto` at runtime. This repo runs no protoc.

| Proto | Services |
|---|---|
| [`knowledge.proto`](common-proto/proto/knowledge.proto) | `HealthService`, `DocumentService` (Create, UpdateStatus, Get, List, Delete, UpdateNote), `ChunkService` (InsertBatch, ListByDocument, Get, Search, UpdateContent) |
| [`conversation.proto`](common-proto/proto/conversation.proto) | `HealthService`, `ConversationService` (Create, List, Get, Rename, Delete, AppendMessage, ListMessages) |

To change a contract, edit and tag it in `common-proto` (see its README), then bump the submodule here: `cd common-proto && git fetch && git checkout <tag>`, and commit the new pointer.

## Events (Redis)

| Event | Published by | Consumed by |
|---|---|---|
| `conversation.deleted` | conversation-service, on Delete | knowledge-service deletes that chat's attachments |
| `document.deleted` | knowledge-service, on every document deletion | business layer: removes files, cancels ingestion |

There is no foreign key across the two databases; `documents.conversation_id` is kept consistent by `conversation.deleted`.

## Prisma

Each service has its own schema, migrations and generated client:

```
apps/<service>/prisma/schema.prisma
apps/<service>/prisma/migrations/
apps/<service>/prisma.config.ts        # datasource URL from env
apps/<service>/src/generated/prisma/   # generated, not committed
```

The client connects through the `pg` driver adapter (`@prisma/adapter-pg`).

**pgvector.** Prisma has no vector type, so in [the knowledge schema](apps/knowledge-service/prisma/schema.prisma) `embedding` and `tsv` are `Unsupported(...)` columns, and [the migration](apps/knowledge-service/prisma/migrations/20261128100729_init/migration.sql) was generated with `prisma migrate dev --create-only` and then edited by hand to add:
- the `vector` extension
- the generated `tsv` column (`to_tsvector('english', content)`)
- the HNSW index (`vector_cosine_ops`) and the GIN index
- the CHECK constraints

CRUD uses the Prisma client. Everything that touches vectors or full-text is parameterised raw SQL through the same client ([`chunks.repository.ts`](apps/knowledge-service/src/chunks.repository.ts)). Search runs in an interactive transaction so `SET LOCAL hnsw.iterative_scan` applies to it alone.

Containers run `prisma migrate deploy` on start. `prisma migrate dev` will report drift for the hand-written objects; that is expected.

## Hybrid search

`ChunkService.Search`:

1. **Vector candidates**: nearest chunks by cosine distance (`<=>`) through the HNSW index, with `hnsw.iterative_scan` so the scope filter does not starve results.
2. **Full-text candidates**: the query's lexemes OR-ed together and ranked with `ts_rank_cd`.
3. **Reciprocal Rank Fusion** of both lists ([rrf.ts](libs/search/src/rrf.ts)): `score = Σ 1 / (60 + rank)`.

Scope: library documents plus the attachments of the given conversation only. Every hit returns its cosine similarity so the caller can drop weak matches.

## Run locally

Postgres and Redis come from `../infra` (`docker compose up -d postgres redis`).

```
git -c protocol.file.allow=always submodule update --init   # the contracts; the flag is needed while the URL is a local path
cp .env.example .env
npm install
npm run prisma:generate
npm run prisma:deploy          # needs the rag_knowledge and rag_conversation databases
npm run build
npm run start:knowledge        # and, in another shell:
npm run start:conversation
npm test                       # unit tests (RRF)
npm run smoke                  # end-to-end gRPC checks; needs Ollama for embeddings
```

Docker: one image per service, `docker build --build-arg APP=knowledge-service .`
