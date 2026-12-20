import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { ComicEmbeddingsService } from './comic-embeddings.service';

describe('ComicEmbeddingsService', () => {
  const prisma = { $queryRaw: jest.fn(), $executeRaw: jest.fn() };
  const service = new ComicEmbeddingsService(
    prisma as unknown as PrismaService,
    new ConfigService({ OPENAI_API_KEY: 'test' }),
  );
  const vector = Array<number>(512).fill(0);
  vector[0] = 1;

  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it('skips the provider when every public document is up to date', async () => {
    prisma.$queryRaw.mockResolvedValue([]);
    const fetchMock = jest.spyOn(global, 'fetch');
    expect(await service.indexBatch()).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reorders embeddings by document index before persisting the batch', async () => {
    const other = [...vector].reverse();
    prisma.$queryRaw.mockResolvedValue([
      { id: 4, document: 'Tòa tháp', fingerprint: 'a' },
      { id: 6, document: 'Học viện', fingerprint: 'b' },
    ]);
    jest.spyOn(global, 'fetch').mockResolvedValue(
      Response.json({
        data: [
          { index: 1, embedding: other },
          { index: 0, embedding: vector },
        ],
      }),
    );
    expect(await service.indexBatch()).toBe(2);
    expect(prisma.$executeRaw).toHaveBeenNthCalledWith(
      1,
      expect.any(Array),
      JSON.stringify(vector),
      4,
      'a',
    );
    expect(prisma.$executeRaw).toHaveBeenNthCalledWith(
      2,
      expect.any(Array),
      JSON.stringify(other),
      6,
      'b',
    );
  });

  it('falls back to keyword retrieval when the provider returns a malformed vector', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      Response.json({
        data: [{ index: 0, embedding: [1] }],
      }),
    );
    expect(await service.queryVector('thám hiểm')).toBeNull();
  });
});
