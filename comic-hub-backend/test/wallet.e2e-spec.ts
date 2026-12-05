import { randomUUID } from 'node:crypto';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { PurchasesService } from '../src/purchases/purchases.service';

describe('Chapter purchases on PostgreSQL', () => {
  const db = new PrismaService();
  const purchases = new PurchasesService(db);
  const slug = randomUUID();
  let userId: number;
  let chapters: { id: number; isPublic: boolean }[];

  beforeAll(async () => {
    const user = await db.user.create({
      data: { name: 'Wallet test', email: slug + '@example.test', coin: 10 },
    });
    userId = user.id;
    const comic = await db.comic.create({
      data: {
        name: 'Wallet test',
        slug,
        author: { create: { name: 'Wallet test', slug } },
        chapters: {
          create: [1, 2, 3].map((chapterNumber) => ({
            chapterNumber,
            name: String(chapterNumber),
            price: 10,
            isPublic: chapterNumber !== 3,
          })),
        },
      },
      include: { chapters: { orderBy: { chapterNumber: 'asc' } } },
    });
    chapters = comic.chapters;
  });

  afterAll(async () => {
    try {
      await db.user.deleteMany({ where: { email: slug + '@example.test' } });
      await db.comic.deleteMany({ where: { slug } });
      await db.author.deleteMany({ where: { slug } });
    } finally {
      await db.$disconnect();
    }
  });

  it('denies unpublished chapters even when the comic is public', async () => {
    await expect(
      purchases.purchaseChapter(userId, chapters[2].id),
    ).rejects.toThrow(NotFoundException);
    await expect(
      purchases.checkChapterAccess(userId, chapters[2].id),
    ).rejects.toThrow(NotFoundException);
  });

  it('allows one spend, preserves the ledger, and handles a retry', async () => {
    const results = await Promise.allSettled(
      chapters
        .slice(0, 2)
        .map(({ id }) => purchases.purchaseChapter(userId, id)),
    );
    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(
      1,
    );
    const purchase = await db.purchase.findFirstOrThrow({ where: { userId } });
    const retry = await purchases.purchaseChapter(userId, purchase.chapterId);
    expect(retry.transaction).toBeNull();
    expect(retry.user.coin).toBe(0);
    expect(await db.transaction.findMany({ where: { userId } })).toMatchObject([
      { balanceBefore: 10, balanceAfter: 0, amount: -10 },
    ]);
  });
});
