# service-layer

NestJS gRPC server and the **only** database client of the RAG chatbot. It stores documents, chunks (with their embeddings), conversations and messages in PostgreSQL + pgvector. It makes no AI calls: embeddings arrive already computed from the Business Layer.

## Contract

[`proto/rag.proto`](proto/rag.proto) is the source of truth. The Business Layer keeps a synced copy.

| Service | RPCs |
|---|---|
| `HealthService` | `Check` |
| `DocumentService` | `Create`, `UpdateStatus`, `Get`, `List`, `Delete` |
| `ChunkService` | `InsertBatch`, `ListByDocument`, `Get`, `Search` |
| `ConversationService` | `Create`, `List`, `Get`, `Rename`, `Delete`, `AppendMessage`, `ListMessages` |

TypeScript types and NestJS decorators are generated into `src/generated/` by `npm run proto:gen` (ts-proto, with the protoc bundled in `grpc-tools`).

## Schema

Created by the TypeORM migration in [`src/database/migrations`](src/database/migrations), which runs at startup.

- `chunks.embedding vector(1024)` with an **HNSW** index (`vector_cosine_ops`)
- `chunks.tsv tsvector` generated from `content`, with a **GIN** index
- Conversation attachments cascade-delete with their conversation

## Hybrid search

`ChunkService.Search` ([chunks.repository.ts](src/chunks/chunks.repository.ts)):

1. **Vector candidates**: nearest chunks by cosine distance (`<=>`) through the HNSW index, with `hnsw.iterative_scan` so the scope filter does not starve results.
2. **Full-text candidates**: the query's lexemes OR-ed together and ranked with `ts_rank_cd`.
3. **Reciprocal Rank Fusion** of both lists ([rrf.ts](src/chunks/rrf.ts)): `score = Σ 1 / (60 + rank)`.

Scope: library documents plus the attachments of the given conversation only. Every hit returns its cosine similarity so the caller can drop weak matches.

## Run

```
cp .env.example .env      # Postgres from ../infra must be running
npm install
npm run build && node dist/main.js
npm test                  # unit tests (RRF)
npm run smoke             # end-to-end gRPC checks; needs Ollama for embeddings
```
