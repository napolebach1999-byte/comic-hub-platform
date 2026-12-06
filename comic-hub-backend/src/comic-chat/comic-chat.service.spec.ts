import { ConfigService } from '@nestjs/config';
import { sqltag } from '@prisma/client/runtime/library';
import { PrismaService } from '../prisma/prisma.service';
import { ComicChatService } from './comic-chat.service';
import { ComicEmbeddingsService } from './comic-embeddings.service';

describe('ComicChatService replies', () => {
  const prisma = {
    $queryRaw: jest.fn<Promise<unknown[]>, Parameters<typeof sqltag>>(),
  };
  const embeddings = { queryVector: jest.fn().mockResolvedValue(null) };
  const turn = {
    role: 'user' as const,
    content: 'Mình nhớ nhân vật phải leo từng tầng tháp.',
  };
  const plan = {
    intent: 'search',
    sort: 'relevance',
    status: null,
    category: null,
    clues: [{ text: 'leo tháp', uncertain: false }],
    reaction: 'À, chi tiết phải leo từng tầng tháp nghe khá đặc biệt đấy.',
    question: 'Bạn nhớ nhân vật leo tháp một mình hay có đồng đội không?',
  };
  const comic = {
    name: 'Tòa tháp',
    slug: 'toa-thap',
    author: 'Tác giả',
    status: 'COMPLETED',
    thumbnail: null,
    description: 'Nhân vật leo từng tầng tháp.',
  };

  function createService(config: Record<string, string>) {
    return new ComicChatService(
      prisma as unknown as PrismaService,
      new ConfigService(config),
      embeddings as unknown as ComicEmbeddingsService,
    );
  }

  function groqResponse(output: object) {
    return Response.json({
      choices: [{ message: { content: JSON.stringify(output) } }],
    });
  }

  function openAiResponse(output: object) {
    return Response.json({
      output: [
        {
          type: 'message',
          content: [{ type: 'output_text', text: JSON.stringify(output) }],
        },
      ],
    });
  }

  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it('returns the Groq reply based on the conversation and empty catalog results', async () => {
    prisma.$queryRaw.mockResolvedValue([]);
    const reply =
      'Mình chưa thấy bộ nào khớp với chuyện leo tháp. Bạn còn nhớ nhân vật vào đó vì lý do gì không?';
    const fetchModel = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(groqResponse(plan))
      .mockResolvedValueOnce(groqResponse({ reply }));
    const service = createService({ GROQ_API_KEY: 'test' });
    const history = [
      { role: 'user' as const, content: 'Giúp mình tìm một bộ nhé.' },
      { role: 'assistant' as const, content: 'Bạn nhớ được cảnh nào?' },
    ];

    await expect(service.reply([...history, turn])).resolves.toEqual({
      reply,
      candidates: [],
    });
    const [endpoint, request] = fetchModel.mock.calls[0];
    expect(endpoint).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(request?.body).toContain(
      '"intent":{"type":"string","enum":["search","browse","help"]}',
    );
    const composeBody = JSON.parse(
      fetchModel.mock.calls[1][1]?.body as string,
    ) as { messages: { role: string; content: string }[] };
    expect(composeBody.messages.slice(1, -1)).toEqual(history);
    expect(JSON.parse(composeBody.messages.at(-1)?.content ?? '')).toEqual({
      message: turn.content,
      search: {
        intent: 'search',
        sort: 'relevance',
        status: null,
        category: null,
      },
      comics: [],
    });
  });

  it('lets OpenAI write the entire reply after receiving the catalog candidates', async () => {
    prisma.$queryRaw.mockResolvedValue([comic]);
    const reply =
      'Tòa tháp có đúng chi tiết leo từng tầng bạn nhớ. Bạn thử xem bìa có quen không nhé.';
    const fetchModel = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(openAiResponse(plan))
      .mockResolvedValueOnce(openAiResponse({ reply }));
    const service = createService({
      OPENAI_API_KEY: 'test',
      COMIC_CHAT_MODEL: 'gpt-4.1-mini',
    });

    await expect(service.reply([turn])).resolves.toEqual({
      reply,
      candidates: [comic],
    });
    const composeBody = JSON.parse(
      fetchModel.mock.calls[1][1]?.body as string,
    ) as { input: { content: string }[]; store: boolean };
    expect(composeBody.store).toBe(false);
    expect(JSON.parse(composeBody.input[0].content)).toMatchObject({
      comics: [
        {
          name: comic.name,
          author: comic.author,
          status: comic.status,
          description: comic.description,
        },
      ],
    });
  });

  it('keeps the catalog results when the reply model call fails', async () => {
    prisma.$queryRaw.mockResolvedValue([comic]);
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(groqResponse(plan))
      .mockResolvedValueOnce(new Response(null, { status: 503 }));

    await expect(
      createService({ GROQ_API_KEY: 'test' }).reply([turn]),
    ).resolves.toEqual({
      reply: `${plan.reaction}\n\n${plan.question}`,
      candidates: [comic],
    });
  });

  it('reports an empty catalog result if the reply provider is unavailable', async () => {
    prisma.$queryRaw.mockResolvedValue([]);
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(groqResponse({ ...plan, question: '' }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }));

    await expect(
      createService({ GROQ_API_KEY: 'test' }).reply([turn]),
    ).resolves.toEqual({
      reply: 'Mình chưa tìm thấy truyện nào khớp trong danh mục.',
      candidates: [],
    });
  });

  it.each([
    ['hot', 'comic."viewTotal" DESC'],
    ['latest', 'comic."lastChapterAt" DESC NULLS LAST'],
    ['newest', 'comic."createdAt" DESC'],
  ])(
    'browses %s comics with catalog filters and skips embeddings',
    async (sort, order) => {
      prisma.$queryRaw.mockResolvedValue([comic]);
      const browsePlan = {
        ...plan,
        intent: 'browse',
        sort,
        status: 'COMPLETED',
        category: 'Hành động',
        clues: [],
        reaction: 'Mình tìm một vài bộ hành động đã hoàn thành nhé.',
        question: '',
      };
      const reply = 'Nếu thích hành động đã full, bạn thử xem bộ này nhé.';
      jest
        .spyOn(global, 'fetch')
        .mockResolvedValueOnce(groqResponse(browsePlan))
        .mockResolvedValueOnce(groqResponse({ reply }));
      const service = createService({ GROQ_API_KEY: 'test' });

      const result = await service.reply([turn], ['da-doc']);
      expect(result.candidates).toEqual([comic]);
      expect(result.reply).toBe(reply);
      expect(embeddings.queryVector).not.toHaveBeenCalled();
      const query = sqltag(...prisma.$queryRaw.mock.calls[0]);
      expect(query.text).toContain(`ORDER BY ${order}`);
      expect(query.text).toContain(
        'comic."isPublic" AND comic."deletedAt" IS NULL',
      );
      expect(query.text).toContain('LIMIT 5');
      expect(query.values).toEqual([
        'da-doc',
        'COMPLETED',
        'Hành động',
        'hanh-dong',
      ]);
      if (sort === 'latest') {
        expect(query.text).toContain('comic."lastChapterAt" IS NOT NULL');
      }
    },
  );

  it('answers a help request without searching the catalog', async () => {
    const helpPlan = {
      ...plan,
      intent: 'help',
      clues: [],
      reaction: 'Mình có thể gợi ý truyện hot hoặc tìm truyện bạn quên tên.',
      question: '',
    };
    const fetchModel = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(groqResponse(helpPlan));
    const service = createService({ GROQ_API_KEY: 'test' });

    await expect(
      service.reply([{ role: 'user', content: 'Bạn làm được gì?' }]),
    ).resolves.toEqual({
      reply: helpPlan.reaction,
      candidates: [],
    });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(fetchModel).toHaveBeenCalledTimes(1);
  });
});
