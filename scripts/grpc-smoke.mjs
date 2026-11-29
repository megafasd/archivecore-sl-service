// End-to-end smoke test of the service layer over gRPC, including the Redis
// event between the conversation and knowledge domains.
// Embeddings come from Ollama so the search results are meaningful.
//   node scripts/grpc-smoke.mjs [host:port]
import grpc from '@grpc/grpc-js';
import protoLoader from '@grpc/proto-loader';
import assert from 'node:assert/strict';
import { join } from 'node:path';

const target = process.argv[2] ?? 'localhost:50051';
const ollama = process.env.OLLAMA_URL ?? 'http://localhost:11434';
const embedModel = process.env.EMBED_MODEL ?? 'qwen3-embedding:0.6b';

const protoRoot = join(import.meta.dirname, '..', 'src', 'app', 'common-proto', 'proto');
const load = (file, pkg) => {
  const def = protoLoader.loadSync(join(protoRoot, file), {
    keepCase: false,
    longs: Number,
    enums: String,
    defaults: true,
    includeDirs: [protoRoot],
  });
  return grpc.loadPackageDefinition(def)[pkg];
};
const healthPkg = load('health/grpc-health-check.proto', 'healthcheck');
const knowledge = load('domain_knowledge/knowledge_service.proto', 'knowledge_service_api');
const conversation = load('domain_conversation/conversation_service.proto', 'conversation_service_api');

const client = (pkg, name) => {
  const c = new pkg[name](target, grpc.credentials.createInsecure());
  return new Proxy(c, {
    get: (t, m) => (req) =>
      new Promise((res, rej) => t[m](req, (err, out) => (err ? rej(err) : res(out)))),
  });
};
const health = client(healthPkg, 'HealthCheckService');
const docs = client(knowledge, 'DocumentService');
const chunks = client(knowledge, 'ChunkService');
const convs = client(conversation, 'ConversationService');
const msgs = client(conversation, 'MessageService');

/** Events are asynchronous: retry an assertion for a few seconds. */
async function eventually(check, what) {
  for (let i = 0; i < 50; i++) {
    try {
      return await check();
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  throw new Error(`timed out waiting for: ${what}`);
}

async function embed(texts) {
  const r = await fetch(`${ollama}/api/embed`, {
    method: 'POST',
    body: JSON.stringify({ model: embedModel, input: texts }),
  });
  return (await r.json()).embeddings;
}

const h = await health.check({ service: '' });
console.log('health', h);
assert.equal(h.status, 'SERVING');

const { conversation: conv } = await convs.createConversation({ title: 'smoke' });
const { document: lib } = await docs.createDocument({
  filename: 'facts.txt',
  mime: 'text/plain',
  modality: 'text',
  scope: 'library',
  sizeBytes: 10,
});
const { document: att } = await docs.createDocument({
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

const ins = await chunks.createChunks({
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
assert.equal(ins.count, 3);
await chunks.createChunks({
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
  await docs.updateDocumentStatus({
    id: d.id,
    status: 'ready',
    error: '',
    durationMs: 0,
  });

const listed = await chunks.listChunks({ documentId: att.id });
console.log('chunk', {
  ...listed.items[0],
  embeddingPreview: listed.items[0].embeddingPreview.slice(0, 3),
});
assert.equal(listed.count, 1);
assert.equal(listed.items[0].embeddingDim, 1024);
assert.equal(listed.items[0].startMs, 1500);

// Paging: limit above 100 is rejected, and pages split the list.
await assert.rejects(chunks.listChunks({ documentId: lib.id, limit: 101 }), /limit/);
const page2 = await chunks.listChunks({ documentId: lib.id, page: 2, limit: 2 });
assert.deepEqual([page2.count, page2.items.length, page2.items[0].chunkIndex], [3, 1, 2]);
console.log('paging: ok');

const search = async (q, conversationId = '') => {
  const [vec] = await embed([q]);
  return (
    await chunks.searchChunks({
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

// documentIds narrows a search to the given files, even when another file matches better.
{
  const [vec] = await embed(['What is the codename of the launch?']);
  const { hits: onlyLib } = await chunks.searchChunks({
    embedding: vec,
    queryText: 'codename launch',
    conversationId: conv.id,
    topK: 3,
    documentIds: [lib.id],
  });
  assert.ok(onlyLib.length > 0, 'restricted search returned nothing');
  assert.ok(onlyLib.every((x) => x.chunk.documentId === lib.id), 'restricted search left its documents');
  await assert.rejects(
    chunks.searchChunks({ embedding: vec, queryText: '', conversationId: '', topK: 3, documentIds: ['not-a-uuid'] }),
    /documentIds/,
  );
  console.log('documentIds narrows the search: ok');
}

const { conversation: other } = await convs.createConversation({ title: 'other' });
hits = await search('What is the codename of the launch?', other.id);
assert.ok(
  !hits.some((x) => x.filename === 'secret.txt'),
  'attachment leaked into another conversation',
);

// Per-conversation overrides of a library chunk: visible only to their conversation.
const libChunk = (await chunks.listChunks({ documentId: lib.id })).items[0];
const { override: ov } = await chunks.createChunkOverride({
  chunkId: libChunk.id,
  conversationId: conv.id,
  before: libChunk.content.split(' ')[0],
  after: 'Corrected',
});
assert.equal(ov.chunkId, libChunk.id);
const ovs = await chunks.listChunkOverrides({ conversationId: conv.id, chunkIds: [libChunk.id] });
assert.deepEqual(ovs.items.map((o) => o.id), [ov.id]);
assert.equal((await chunks.listChunkOverrides({ conversationId: other.id })).items?.length ?? 0, 0);
await assert.rejects(
  chunks.deleteChunkOverride({ id: ov.id, conversationId: other.id }),
  /not found/,
);
// Wording that is not in the chunk would never change anything: refused, nothing stored.
await assert.rejects(
  chunks.createChunkOverride({ chunkId: libChunk.id, conversationId: conv.id, before: 'zzz not in this chunk', after: 'x' }),
  /wording is not in chunk/,
);
assert.equal((await chunks.listChunkOverrides({ conversationId: conv.id })).items.length, 1);
console.log('chunk overrides are per conversation and must match the chunk: ok');

// Compare-and-set: a stale expectedContent is refused and the chunk is unchanged.
const [libVec0] = await embed([libChunk.content]);
await assert.rejects(
  chunks.updateChunk({
    id: libChunk.id,
    content: 'something else',
    tokenCount: 2,
    embedding: libVec0,
    expectedContent: 'not the current text',
  }),
  /ABORTED|changed since/,
);
assert.equal((await chunks.getChunk({ id: libChunk.id })).chunk.content, libChunk.content);
console.log('updateChunk with a stale expectedContent is refused: ok');

await msgs.createMessage({
  conversationId: conv.id,
  role: 'user',
  content: 'hi',
  citationsJson: '',
  promptTokens: 0,
  completionTokens: 0,
});
await msgs.createMessage({
  conversationId: conv.id,
  role: 'assistant',
  content: 'hello',
  citationsJson: '[{"chunkId":"x"}]',
  promptTokens: 42,
  completionTokens: 7,
});
const listedMsgs = await msgs.listMessages({ conversationId: conv.id });
assert.equal(listedMsgs.items.length, 2);
assert.equal(listedMsgs.items[1].promptTokens, 42);

await assert.rejects(
  docs.getDocument({ id: '00000000-0000-0000-0000-000000000000' }),
  /NOT_FOUND|not found/,
);
await assert.rejects(
  chunks.searchChunks({
    embedding: [1, 2],
    queryText: '',
    conversationId: '',
    topK: 3,
  }),
  /dimensions/,
);

// Deleting a conversation removes its messages (same schema) and, through the
// conversation.deleted event, its attachments in the knowledge domain.
await convs.deleteConversation({ id: conv.id });
await convs.deleteConversation({ id: other.id });
await assert.rejects(msgs.listMessages({ conversationId: conv.id }), /not found/);
await eventually(
  () => assert.rejects(docs.getDocument({ id: att.id }), /not found/),
  'attachment removed by conversation.deleted',
);
console.log('conversation.deleted removed the attachment in the knowledge domain: ok');
await eventually(
  async () =>
    assert.equal((await chunks.listChunkOverrides({ conversationId: conv.id })).items?.length ?? 0, 0),
  'overrides removed by conversation.deleted',
);
console.log('conversation.deleted removed the overrides: ok');
await docs.deleteDocument({ id: lib.id });
console.log('all checks passed');
