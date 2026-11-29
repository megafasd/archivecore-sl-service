import { Chunk } from 'src/app/common-proto/messages/domain_knowledge/chunk/chunk_entities';
import { IChunkRepository } from '../interfaces/chunk-repository.interface';
import { ChunkService } from './chunk.service';

const ID = '0192f3a0-0000-7000-8000-000000000001';
const DOC = '0192f3a0-0000-7000-8000-0000000000d1';
const vec = (n = 1024) => Array.from({ length: n }, () => 0.1);

const chunk: Chunk = {
  id: ID,
  documentId: DOC,
  chunkIndex: 0,
  content: 'x',
  tokenCount: 1,
  startMs: -1,
  endMs: -1,
  framePath: '',
  page: 0,
  embeddingDim: 1024,
  embeddingPreview: [],
  edited: false,
};
const CONV = '0192f3a0-0000-7000-8000-0000000000c1';

describe('ChunkService', () => {
  let repo: jest.Mocked<IChunkRepository>;
  let service: ChunkService;

  beforeEach(() => {
    delete process.env.EMBED_DIM;
    repo = {
      CreateChunks: jest.fn(),
      GetChunk: jest.fn(),
      ListChunks: jest.fn(),
      SearchChunks: jest.fn(),
      UpdateChunk: jest.fn(),
      CreateOverride: jest.fn(),
      ListOverrides: jest.fn(),
      DeleteOverride: jest.fn(),
      DeleteOverridesByConversation: jest.fn(),
    };
    service = new ChunkService(repo);
  });

  it('stores chunks and returns the count', async () => {
    repo.CreateChunks.mockResolvedValue(1);
    const chunks = [
      {
        chunkIndex: 0,
        content: 'x',
        tokenCount: 1,
        startMs: -1,
        endMs: -1,
        framePath: '',
        page: 0,
        embedding: vec(),
      },
    ];
    await expect(
      service.CreateChunks({ documentId: DOC, chunks }),
    ).resolves.toEqual({ count: 1 });
    expect(repo.CreateChunks).toHaveBeenCalledWith(DOC, chunks);
  });

  it('rejects an embedding of the wrong size before touching the database', async () => {
    await expect(
      service.CreateChunks({
        documentId: DOC,
        chunks: [
          {
            chunkIndex: 0,
            content: 'x',
            tokenCount: 1,
            startMs: -1,
            endMs: -1,
            framePath: '',
            page: 0,
            embedding: [1, 2],
          },
        ],
      }),
    ).rejects.toThrow(/2 dimensions, expected 1024/);
    expect(repo.CreateChunks).not.toHaveBeenCalled();
  });

  it('throws NOT_FOUND for a missing chunk', async () => {
    repo.GetChunk.mockResolvedValue(null);
    await expect(service.GetChunk({ id: ID })).rejects.toThrow(/not found/);
  });

  it('pages chunks of a document', async () => {
    repo.ListChunks.mockResolvedValue({ count: 101, items: [chunk] });
    await expect(
      service.ListChunks({ documentId: DOC, page: 2, limit: 100 }),
    ).resolves.toEqual({ count: 101, items: [chunk], page: 2, limit: 100 });
  });

  it('searches with defaults for unset fields', async () => {
    repo.SearchChunks.mockResolvedValue([]);
    await service.SearchChunks({
      embedding: vec(),
      queryText: 'q',
      conversationId: '',
      topK: 0,
      documentIds: [],
    });
    expect(repo.SearchChunks).toHaveBeenCalledWith({
      embedding: vec(),
      queryText: 'q',
      conversationId: null,
      topK: 8,
      documentIds: [],
    });
  });

  it('rejects a search embedding of the wrong size', async () => {
    await expect(
      service.SearchChunks({
        embedding: [1],
        queryText: '',
        conversationId: '',
        topK: 3,
        documentIds: [],
      }),
    ).rejects.toThrow(/dimensions/);
  });

  it('updates a chunk or throws NOT_FOUND', async () => {
    repo.UpdateChunk.mockResolvedValueOnce({
      chunk: { ...chunk, edited: true },
      conflict: false,
    });
    await expect(
      service.UpdateChunk({
        id: ID,
        content: 'y',
        tokenCount: 1,
        embedding: vec(),
        expectedContent: '',
      }),
    ).resolves.toEqual({ chunk: { ...chunk, edited: true } });

    repo.UpdateChunk.mockResolvedValueOnce({ chunk: null, conflict: false });
    await expect(
      service.UpdateChunk({
        id: ID,
        content: 'y',
        tokenCount: 1,
        embedding: vec(),
        expectedContent: '',
      }),
    ).rejects.toThrow(/not found/);
  });

  it('passes the expected content and reports a changed chunk as a conflict', async () => {
    repo.UpdateChunk.mockResolvedValueOnce({ chunk: null, conflict: true });
    await expect(
      service.UpdateChunk({
        id: ID,
        content: 'y',
        tokenCount: 1,
        embedding: vec(),
        expectedContent: 'x',
      }),
    ).rejects.toThrow(/changed since it was read/);
    expect(repo.UpdateChunk).toHaveBeenCalledWith(ID, 'y', 1, vec(), 'x');
  });

  describe('overrides', () => {
    const override = {
      id: '0192f3a0-0000-7000-8000-0000000000e1',
      chunkId: ID,
      conversationId: CONV,
      before: 'top of my lip',
      after: 'top of my mind',
      createdAt: '2026-11-29T00:00:00.000Z',
    };

    it('creates one, or throws NOT_FOUND for a missing chunk', async () => {
      repo.CreateOverride.mockResolvedValueOnce({ override, conflict: false });
      await expect(
        service.CreateChunkOverride({
          chunkId: ID,
          conversationId: CONV,
          before: override.before,
          after: override.after,
        }),
      ).resolves.toEqual({ override });

      repo.CreateOverride.mockResolvedValueOnce({
        override: null,
        conflict: false,
      });
      await expect(
        service.CreateChunkOverride({
          chunkId: ID,
          conversationId: CONV,
          before: 'a',
          after: 'b',
        }),
      ).rejects.toThrow(/not found/);
    });

    it('throws a conflict when the wording is not in the chunk', async () => {
      repo.CreateOverride.mockResolvedValueOnce({
        override: null,
        conflict: true,
      });
      await expect(
        service.CreateChunkOverride({
          chunkId: ID,
          conversationId: CONV,
          before: 'words not in it',
          after: 'b',
        }),
      ).rejects.toThrow(/wording is not in chunk/);
    });

    it('lists the overrides of a conversation, optionally for given chunks', async () => {
      repo.ListOverrides.mockResolvedValue([override]);
      await expect(
        service.ListChunkOverrides({ conversationId: CONV, chunkIds: [ID] }),
      ).resolves.toEqual({ items: [override] });
      expect(repo.ListOverrides).toHaveBeenCalledWith(CONV, [ID]);
    });

    it('deletes only within the conversation', async () => {
      repo.DeleteOverride.mockResolvedValueOnce(true);
      await expect(
        service.DeleteChunkOverride({ id: override.id, conversationId: CONV }),
      ).resolves.toEqual({ success: true });

      repo.DeleteOverride.mockResolvedValueOnce(false);
      await expect(
        service.DeleteChunkOverride({ id: override.id, conversationId: CONV }),
      ).rejects.toThrow(/not found/);
    });
  });
});
