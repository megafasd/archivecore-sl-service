# Changelog

All notable changes to this project are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [1.3.1] - 2026-11-29

### Summary
A chunk override must match the chunk.

### Added
N/A

### Changed
N/A

### Fixed
- **`CreateChunkOverride`** stored an override whose `before` did not occur in the chunk, which then changed nothing. The wording is now checked in the same statement as the insert; when it is missing the call fails with `ABORTED` ("This wording is not in chunk …"), and `NOT_FOUND` still means the chunk does not exist. The smoke test covers it.

### Deprecated
N/A

### Removed
N/A

### Security
N/A

## [1.3.0] - 2026-11-29

### Summary
Per-conversation chunk overrides, compare-and-set chunk updates, PDF pages on chunks, and full-text search that also matches words as written.

### Added
- **Chunk overrides:** `CreateChunkOverride`, `ListChunkOverrides` and `DeleteChunkOverride`. An override is a correction one conversation reads into a library chunk at prompt time, without changing the chunk. A conversation can only see and delete its own. They are removed with their chunk (cascade) and with their conversation (`conversation.deleted`). Needs rag-db-schema changeset `knowledge-004-chunk-override`.
- **`page` on chunks:** stored by `CreateChunks` and returned on every chunk (0 = none). Needs `knowledge-003-chunk-page`.
- **`UpdateChunk.expectedContent`:** when set, the update happens only if the content is still exactly that; otherwise `ABORTED`. Two corrections can no longer overwrite each other.

### Changed
- **Full-text candidates** OR the stemmed English query with the words as written (English stopwords skipped, since `ts_rank_cd` has no IDF), matching the new `tsv` column. Needs `knowledge-005-tsv-simple`.
- **Vector candidates** are materialised and re-sorted by exact distance, as pgvector recommends with `hnsw.iterative_scan = relaxed_order`, because that order becomes the vector rank in RRF.
- **Submodule:** `common-proto` on v2.2.0.
- **`prisma/schema.prisma`:** `chunk.page`, `chunk_override`, the `tsv` expression and the `image` modality.

### Fixed
N/A

### Deprecated
N/A

### Removed
N/A

### Security
N/A

## [1.2.0] - 2026-11-29

### Summary
Messages carry the personality that wrote them.

### Added
- **`personality` on messages:** `CreateMessage` stores it (unset = `neutral`), and `Message` returns it. Needs rag-db-schema changeset `conversation-002-message-personality`.

### Changed
- **Submodule:** `common-proto` on v2.1.0.
- **`prisma/schema.prisma`:** pulled again for `message.personality`.

### Fixed
N/A

### Deprecated
N/A

### Removed
N/A

### Security
N/A

## [1.1.0] - 2026-11-29

### Summary
The database schema moved to the new `rag-db-schema` repo (Liquibase), as the reference project's lives in `reference-db-schema`. This service only introspects it.

### Added
- **`npm run prisma:pull`:** introspects the database into `prisma/schema.prisma`.

### Changed
- **`prisma/schema.prisma`:** now exactly what `prisma db pull` produces, so a re-pull is a no-op.
- **Docker image:** no longer runs migrations on start, and no longer needs openssl or the Prisma schema engine.

### Fixed
N/A

### Deprecated
N/A

### Removed
- **Migrations:** `prisma/migrations/20261129000000_init` and `npm run prisma:deploy`. `prisma/migrations` keeps only `migration_lock.toml`.

### Security
N/A

## [1.0.0] - 2026-11-29

### Summary
The structure and naming now follow a reference service-layer layout. `knowledge-service` and `conversation-service` are merged into one app with one database.

### Added
- **DTOs:** class-validator DTOs for every RPC, applied through `BaseGrpcController.validateAndTransform`.
- **DI tokens:** abstract classes `I<Entity>Service` / `I<Entity>Repository` with `{ provide, useClass }` bindings.
- **Paging:** paged list RPCs (`page`, `limit` ≤ 100, `count`).
- **Health:** the standard `healthcheck.HealthCheckService`.
- **Tests:** unit tests for every service, and a gRPC health e2e test in `test/`.

### Changed
- **Layout:**
  - `src/app/main.ts`
  - `src/app/common/`
  - `src/app/modules/<domain>-domain/<entity>/domain/{controllers,services,repositories,interfaces,dto}/`
- **Submodule:** `common-proto` moved to `src/app/common-proto`, and the contracts are on v2.0.0 (per-entity protos, `<domain>_service_api` packages, `Create/Get/List/Update/Delete<Entity>` RPCs).
- **Database:** one database with the Postgres schemas `knowledge` and `conversation`, replacing `rag_knowledge` and `rag_conversation`. There is a single `prisma/schema.prisma` with snake_case models named after their tables, plus a new baseline migration.
- **Build:**
  - one gRPC server on `GRPC_URL`
  - imports use `src/...`
  - nest builds with swc
  - `start:prod` runs `node dist/app/main`

### Fixed
N/A

### Deprecated
N/A

### Removed
- **Monorepo layout:** `apps/` and `libs/`, and the `@app/*` path aliases.
- **Old env vars:** `KNOWLEDGE_*` and `CONVERSATION_*` (`DATABASE_URL` and `GRPC_URL` replace them).

### Security
N/A
