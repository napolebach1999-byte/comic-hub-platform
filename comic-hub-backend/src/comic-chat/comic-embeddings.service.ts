import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

type Document = { id: number; document: string; fingerprint: string };

@Injectable()
export class ComicEmbeddingsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ComicEmbeddingsService.name);
  private timer?: NodeJS.Timeout;
  private running = false;
  private active?: Promise<void>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    if (!this.config.get<string>('OPENAI_API_KEY')) return;
    this.running = true;
    this.schedule(1000);
  }

  async onModuleDestroy() {
    this.running = false;
    clearTimeout(this.timer);
    await this.active;
  }

  private schedule(delay: number) {
    if (!this.running) return;
    this.timer = setTimeout(() => {
      this.active = this.indexBatch().then(
        (count) => this.schedule(count === 16 ? 1000 : 60_000),
        () => {
          this.logger.warn(
            'Could not refresh comic embeddings. Will retry in one minute.',
          );
          this.schedule(60_000);
        },
      );
    }, delay);
    this.timer.unref();
  }

  async indexBatch() {
    const docs = await this.prisma.$queryRaw<Document[]>`
      SELECT d.* FROM "ComicSearchDocument" d
      LEFT JOIN "ComicEmbedding" e ON e."comicId" = d.id
      WHERE e.fingerprint IS DISTINCT FROM d.fingerprint ORDER BY d.id LIMIT 16
    `;
    if (!docs.length) return 0;
    const vectors = await this.embed(docs.map((d) => d.document));
    for (const [i, doc] of docs.entries()) {
      await this.prisma.$executeRaw`
        INSERT INTO "ComicEmbedding" ("comicId", fingerprint, embedding)
        SELECT id, fingerprint, ${vectors[i]}::vector FROM "ComicSearchDocument"
        WHERE id = ${doc.id} AND fingerprint = ${doc.fingerprint}
        ON CONFLICT ("comicId") DO UPDATE SET fingerprint = EXCLUDED.fingerprint, embedding = EXCLUDED.embedding
      `;
    }
    return docs.length;
  }

  async queryVector(input: string) {
    if (!this.config.get<string>('OPENAI_API_KEY')) return null;
    try {
      return (await this.embed([input]))[0];
    } catch {
      this.logger.warn(
        'Embedding unavailable. Using keyword search for this turn.',
      );
      return null;
    }
  }

  private async embed(input: string[]): Promise<string[]> {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.config.get<string>('OPENAI_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        model: 'text-embedding-3-small',
        dimensions: 512,
        input,
      }),
    });
    if (!response.ok) throw new Error('Embedding request failed');
    const payload = (await response.json()) as {
      data: { index: number; embedding: number[] }[];
    };
    if (!Array.isArray(payload.data) || payload.data.length !== input.length)
      throw new Error('Incomplete embeddings');
    return payload.data
      .sort((a, b) => a.index - b.index)
      .map((item, index) => {
        if (
          item.index !== index ||
          !Array.isArray(item.embedding) ||
          item.embedding.length !== 512 ||
          !item.embedding.every(Number.isFinite) ||
          !item.embedding.some((v) => v !== 0)
        )
          throw new Error('Invalid embedding');
        return JSON.stringify(item.embedding);
      });
  }
}
