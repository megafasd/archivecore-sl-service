// End-to-end smoke test of the gRPC API against a running Service Layer and Postgres.
// Embeddings come from Ollama so the search results are meaningful.
//   node scripts/grpc-smoke.mjs [host:port]
import grpc from '@grpc/grpc-js';
import protoLoader from '@grpc/proto-loader';
import assert from 'node:assert/strict';
import { join } from 'node:path';

const target = process.argv[2] ?? 'localhost:50051';
const ollama = process.env.OLLAMA_URL ?? 'http://localhost:11434';
const embedModel = process.env.EMBED_MODEL ?? 'qwen3-embedding:0.6b';

const def = protoLoader.loadSync(
  join(import.meta.dirname, '..', 'proto', 'rag.proto'),
  {
    keepCase: false,
    longs: Number,
    enums: String,
    defaults: true,
  },
);
const pkg = grpc.loadPackageDefinition(def).rag.v1;
const client = (name) => {
  const c = new pkg[name](target, grpc.credentials.createInsecure());
  return new Proxy(c, {
    get: (t, m) => (req) =>
      new Promise((res, rej) =>
        t[m](req, (err, out) => (err ? rej(err) : res(out))),
      ),
  });
};
const health = client('HealthService');
const docs = client('DocumentService');
const chunks = client('ChunkService');
const convs = client('ConversationService');

async function embed(texts) {
  const r = await fetch(`${ollama}/api/embed`, {
    method: 'POST',
    body: JSON.stringify({ model: embedModel, input: texts }),
  });
  return (await r.json()).embeddings;
}

const h = await health.check({});
console.log('health', h);
assert.equal(h.database, true);

const conv = await convs.create({ title: 'smoke' });
const lib = await docs.create({
  filename: 'facts.txt',
  mime: 'text/plain',
  modality: 'text',
  scope: 'library',
  sizeBytes: 10,
});
const att = await docs.create({
  filename: 'secret.txt',
  mime: 'text/plain',
  modality: 'text',
  scope: 'conversation',
  conversationId: conv.id,
  sizeBytes: 10,
});

const libTexts = [
  'The Eiffel Tower is in Paris and was completed in 1889.',
  'Photosynthesis converts sunlight, water and carbon dioxide into glucose.',
  'The capybara is the largest living rodent, native to South America.',
];
const attTexts = ['The project codename for the Q3 launch is BLUE HERON.'];
const [libVecs, attVecs] = [await embed(libTexts), await embed(attTexts)];

const ins = await chunks.insertBatch({
  documentId: lib.id,
  chunks: libTexts.map((content, i) => ({
    chunkIndex: i,
    content,
    tokenCount: 12,
    startMs: -1,
    endMs: -1,
    embedding: libVecs[i],
  })),
});
assert.equal(ins.inserted, 3);
await chunks.insertBatch({
  documentId: att.id,
  chunks: [
    {
      chunkIndex: 0,
      content: attTexts[0],
      tokenCount: 12,
      startMs: 1500,
      endMs: 9000,
      framePath: 'f/0.jpg',
      embedding: attVecs[0],
    },
  ],
});
for (const d of [lib, att])
  await docs.updateStatus({
    id: d.id,
    status: 'ready',
    error: '',
    durationMs: 0,
  });

const listed = await chunks.listByDocument({ id: att.id });
console.log('chunk', {
  ...listed.chunks[0],
  embeddingPreview: listed.chunks[0].embeddingPreview.slice(0, 3),
});
assert.equal(listed.chunks[0].embeddingDim, 1024);
assert.equal(listed.chunks[0].startMs, 1500);

const search = async (q, conversationId = '') => {
  const [vec] = await embed([q]);
  return (
    await chunks.search({
      embedding: vec,
      queryText: q,
      conversationId,
      topK: 3,
    })
  ).hits;
};

let hits = await search('Which animal is the biggest rodent?');
console.log(
  'rodent ->',
  hits.map(
    (x) =>
      `${x.similarity.toFixed(3)} v${x.vectorRank} t${x.textRank} ${x.chunk.content.slice(0, 40)}`,
  ),
);
assert.match(hits[0].chunk.content, /capybara/);

hits = await search('What is the codename of the launch?');
assert.ok(
  !hits.some((x) => x.filename === 'secret.txt'),
  'attachment leaked into library-only search',
);
hits = await search('What is the codename of the launch?', conv.id);
assert.equal(hits[0].filename, 'secret.txt');
console.log('attachment visible only inside its conversation: ok');

const other = await convs.create({ title: 'other' });
hits = await search('What is the codename of the launch?', other.id);
assert.ok(
  !hits.some((x) => x.filename === 'secret.txt'),
  'attachment leaked into another conversation',
);

await convs.appendMessage({
  conversationId: conv.id,
  role: 'user',
  content: 'hi',
  citationsJson: '',
  promptTokens: 0,
  completionTokens: 0,
});
await convs.appendMessage({
  conversationId: conv.id,
  role: 'assistant',
  content: 'hello',
  citationsJson: '[{"chunkId":"x"}]',
  promptTokens: 42,
  completionTokens: 7,
});
const msgs = await convs.listMessages({ id: conv.id });
assert.equal(msgs.messages.length, 2);
assert.equal(msgs.messages[1].promptTokens, 42);

await assert.rejects(
  docs.get({ id: '00000000-0000-0000-0000-000000000000' }),
  /NOT_FOUND|not found/,
);
await assert.rejects(
  chunks.search({
    embedding: [1, 2],
    queryText: '',
    conversationId: '',
    topK: 3,
  }),
  /dimensions/,
);

// Clean up: deleting a conversation cascades to its messages and attachments.
await convs.delete({ id: conv.id });
await convs.delete({ id: other.id });
await assert.rejects(docs.get({ id: att.id }), /not found/);
await docs.delete({ id: lib.id });
console.log('all checks passed');
