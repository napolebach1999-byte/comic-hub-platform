import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { ComicChatService } from '../src/comic-chat/comic-chat.service';
import { ComicEmbeddingsService } from '../src/comic-chat/comic-embeddings.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Comic Chat catalog retrieval', () => {
  const db = new PrismaService();
  const slug = randomUUID();
  const config = new ConfigService({ GROQ_API_KEY: 'test' });
  const embeddings = new ComicEmbeddingsService(db, config);
  const chat = new ComicChatService(db, config, embeddings);

  beforeAll(async () => {
    const author = await db.author.create({ data: { name: slug, slug } });
    await db.comic.createMany({
      data: ['first', 'second', 'hidden', 'deleted'].map((name, index) => ({
        authorId: author.id,
        name,
        slug: slug + name,
        viewTotal: index,
        isPublic: name !== 'hidden',
        deletedAt: name === 'deleted' ? new Date() : null,
      })),
    });
  });

  afterAll(async () => {
    try {
      await db.comic.deleteMany({ where: { author: { slug } } });
      await db.author.deleteMany({ where: { slug } });
    } finally {
      await db.$disconnect();
    }
  });

  afterEach(() => jest.restoreAllMocks());

  it('finds public books by author, ranks by views and respects exclusions', async () => {
    jest.spyOn(embeddings, 'queryVector').mockResolvedValue(null);
    const plan = {
      intent: 'search',
      sort: 'hot',
      status: null,
      category: null,
      clues: [{ text: slug, uncertain: false }],
      reaction: 'Để mình tìm nhé.',
      question: '',
    };
    const model = jest.spyOn(global, 'fetch');
    const turns = [
      { role: 'user' as const, content: 'Truyện nổi nhất của ' + slug },
    ];
    for (const excluded of [[], [slug + 'second']]) {
      for (const payload of [plan, { reply: 'Mình tìm được rồi.' }]) {
        model.mockResolvedValueOnce(
          Response.json({
            choices: [{ message: { content: JSON.stringify(payload) } }],
          }),
        );
      }
      const { candidates } = await chat.reply(turns, excluded);
      expect(candidates.map(({ name }) => name)).toEqual(
        excluded.length ? ['first'] : ['second', 'first'],
      );
    }
  });
});
