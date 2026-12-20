import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

// All wallet writers must read the balance under the same transaction lock.
export async function lockWallet(tx: Prisma.TransactionClient, userId: number) {
  const [user] = await tx.$queryRaw<{ id: number; coin: number }[]>`
    SELECT id, coin FROM "User" WHERE id = ${userId} FOR UPDATE
  `;
  if (!user) throw new NotFoundException('User not found');
  return user;
}
