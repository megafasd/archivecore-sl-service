# Archive Core: service layer (archivecore-sl-service)

Part of **Archive Core**, a six-repo project (archivecore-bl-api, archivecore-sl-service, archivecore-web, archivecore-infra, archivecore-db-schema, archivecore-common-proto) cloned side by side in one folder; see [Get the code](https://github.com/megafasd/archivecore-infra#2-get-the-code).

The data service of Archive Core. It is one NestJS app serving gRPC, and it reads and writes one PostgreSQL database (with pgvector) through **Prisma**. It makes no AI calls: embeddings arrive already computed from the business layer.

It does **not** own the database schema. Tables, indexes and extensions are defined and migrated in [`rag-db-schema`](https://github.com/megafasd/archivecore-db-schema) (Liquibase), as the reference project's database is in `reference-db-schema`. This repo only introspects the schema and generates the Prisma client.

The structure and naming follow a reference service-layer layout (`reference-sl-service`).

| Domain | Postgres schema | gRPC services (package) | Owns |
|---|---|---|---|
| knowledge | `knowledge` | `DocumentService`, `ChunkService` (`knowledge_service_api`) | documents, chunks, vectors, hybrid search, per-conversation chunk overrides |
| conversation | `conversation` | `ConversationService`, `MessageService` (`conversation_service_api`) | conversations, messages |
| health | (none) | `HealthCheckService` (`healthcheck`) | SERVING when the database and pgvector answer |

One gRPC server listens on `GRPC_URL` (default `0.0.0.0:50051`). There is no HTTP server.

## Layout

```
prisma/schema.prisma                 # introspected from the database (prisma db pull); models = table names
prisma/migrations/migration_lock.toml  # lock file only: migrations live in rag-db-schema
prisma.config.ts
src/generated/prisma/                # generated client, not committed
src/app/
  main.ts, tracing.ts, app.module.ts
  common/                            # cross-cutting: bootstrap, configs, constants, base controller, Prisma, event bus
  common-proto/                      # git submodule: proto/ + generated messages/
  modules/
    health/
    knowledge-domain/{document,chunk}/
    conversation-domain/{conversation,message}/
test/                                # e2e (jest-e2e.json)
```

Every entity module has the same shape:

```
<entity>/
  <entity>.module.ts                 # { provide: I<Entity>Service, useClass: <Entity>Service } etc.
  domain/
    controllers/<entity>.grpc.controller.ts   # @<Entity>ServiceControllerMethods(), extends BaseGrpcController
    services/<entity>.service.ts(+.spec.ts)   # extends I<Entity>Service; business rules, NOT_FOUND, events
    repositories/<entity>.repository.ts       # extends I<Entity>Repository; Prisma, private toEntity()
    interfaces/<entity>-{service,repository}.interface.ts   # abstract classes used as DI tokens
    dto/{create,get,list,update,delete}-<entity>.dto.ts     # class-validator
```

### Conventions

- **Request flow:** the controller validates each request into its DTO (`validateAndTransform`), then the service applies business rules, then the repository does data access.
- **Method names:** controller methods are lowerCamel RPC names (`createDocument`); service and repository methods are PascalCase RPC names (`CreateDocument`).
- **List RPCs** take `page` and `limit`, where `limit` is at most 100 and 0 means 100. They return `{ count, items, page, limit }`.
- **Imports** are absolute from the repo root (`src/app/...`, via `baseUrl`/`paths`) across modules, and relative inside a module.

## Contracts

The `.proto` files and the TypeScript generated from them live in [`common-proto`](https://github.com/megafasd/archivecore-common-proto), a git submodule mounted at `src/app/common-proto/`. Code imports generated types from `src/app/common-proto/messages/<domain_x>/<entity>/<entity>_service`. The server loads each domain's aggregator proto (`proto/<domain_x>/<domain>_service.proto`), which nest-cli copies into `dist`. This repo runs no protoc.

To change a contract, edit and tag it in `common-proto` (see its README). Then bump the submodule here: `cd src/app/common-proto && git fetch && git checkout <tag>`, and commit the new pointer.

## Events (Redis)

| Event | Published by | Consumed by |
|---|---|---|
| `conversation.deleted` | `ConversationService.DeleteConversation` | knowledge domain: deletes that chat's attachments |
| `document.deleted` | every document deletion | business layer: removes files, cancels ingestion |

There is no foreign key between the two schemas. `knowledge.document.conversation_id` is kept consistent by `conversation.deleted`.

## Prisma

The client connects through the `pg` driver adapter (`@prisma/adapter-pg`). It is generated into `src/generated/prisma` and imported as `src/generated/prisma/client`.

**Schema changes** are made in `rag-db-schema`. Add a numbered SQL file there and apply it, then come back here:

```
npm run prisma:pull        # rewrites prisma/schema.prisma from DATABASE_URL (keeps the /// field docs)
npm run prisma:generate    # regenerates src/generated/prisma
```

Commit the pulled `schema.prisma` unchanged, so pulling again is a no-op. Never run `prisma migrate` here: `prisma/migrations` holds only the lock file.

**pgvector:** Prisma has no vector type, so `chunk.embedding` and `chunk.tsv` are `Unsupported(...)` columns. Introspection shows the embedding as `vector` without its dimension; the real column is `vector(1024)` in rag-db-schema. The CHECK constraints are not visible to Prisma either.

CRUD uses the Prisma client. Everything that touches vectors or full text is parameterised raw SQL through the same client, in [`chunk.repository.ts`](src/app/modules/knowledge-domain/chunk/domain/repositories/chunk.repository.ts). Search runs in an interactive transaction, so `SET LOCAL hnsw.iterative_scan` applies to that search alone.

## Hybrid search

`ChunkService.SearchChunks` works in three steps:

1. **Vector candidates:** the nearest chunks by cosine distance (`<=>`) through the HNSW index. `hnsw.iterative_scan` is set so the scope filter does not starve the results.
2. **Full-text candidates:** the query's lexemes are OR-ed together and ranked with `ts_rank_cd`.
3. **Reciprocal Rank Fusion** of both lists ([rrf.util.ts](src/app/modules/knowledge-domain/chunk/domain/utils/rrf.util.ts)): `score = Σ 1 / (60 + rank)`.

The scope is library documents plus the attachments of the given conversation only. Every hit returns its cosine similarity, so the caller can drop weak matches.

## Run locally

Postgres and Redis come from `../archivecore-infra`. Start them and apply the schema:

```
docker compose -f ../archivecore-infra/docker-compose.yml up -d postgres redis
docker compose -f ../archivecore-infra/docker-compose.yml run --rm db-schema   # Liquibase update from ../archivecore-db-schema
```

Then:

```
git submodule update --init      # the contracts; not needed if you cloned with --recurse-submodules
cp .env.example .env
npm install
npm run prisma:generate
npm run build
npm run start:prod             # or: npm run start:dev
npm test                       # unit tests
npm run test:e2e               # boots the app and calls the gRPC health check (needs Postgres + Redis)
npm run smoke                  # end-to-end gRPC checks; needs Ollama for embeddings
```

To build the Docker image: `docker build .`
