import { describe, it, expect, vi, beforeEach } from 'vitest';

const { prisma, tx } = vi.hoisted(() => ({
  tx: {
    cartItem: { findMany: vi.fn(), deleteMany: vi.fn() },
    coupon: { findUnique: vi.fn() },
    order: { create: vi.fn() },
    orderItem: { create: vi.fn() },
    gameKey: { findMany: vi.fn(), updateMany: vi.fn() },
  },
  prisma: { order: { findMany: vi.fn() }, $transaction: vi.fn() },
}));

vi.mock('../lib/db', () => ({ prisma }));

import { createOrderFromCart } from '../lib/orders';

const line = (game) => ({
  editionId: 7,
  quantity: 1,
  edition: { id: 7, platform: 'STEAM', priceVnd: 100000, discountPercent: 0, saleEndsAt: null, game },
});
const visible = { title: 'Visible Game', releaseDate: null, hidden: false };
const secret = { title: 'Secret Game', releaseDate: null, hidden: true };

beforeEach(() => {
  vi.resetAllMocks();
  prisma.order.findMany.mockResolvedValue([]);
  prisma.$transaction.mockImplementation((fn) => fn(tx));
  tx.order.create.mockResolvedValue({ id: 1 });
  tx.orderItem.create.mockResolvedValue({ id: 2 });
  tx.gameKey.findMany.mockResolvedValue([]);
});

describe('hidden games cannot be ordered', () => {
  it('rejects a cart that holds a hidden game and names it', async () => {
    tx.cartItem.findMany.mockResolvedValue([line(secret)]);
    const err = await createOrderFromCart({ id: 3 }).catch((e) => e);
    expect(err.status).toBe(400);
    expect(err.message).toContain('Secret Game');
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('rejects the whole order when only one of several games is hidden', async () => {
    tx.cartItem.findMany.mockResolvedValue([line(visible), line(secret)]);
    await expect(createOrderFromCart({ id: 3 })).rejects.toMatchObject({ status: 400 });
    expect(tx.order.create).not.toHaveBeenCalled();
    expect(tx.gameKey.updateMany).not.toHaveBeenCalled();
  });

  it('lets a visible game past the hidden rule (it then fails only on stock)', async () => {
    tx.cartItem.findMany.mockResolvedValue([line(visible)]);
    await expect(createOrderFromCart({ id: 3 })).rejects.toMatchObject({ status: 409 });
    expect(tx.order.create).toHaveBeenCalled();
  });
});
