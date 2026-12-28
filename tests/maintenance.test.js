import { describe, it, expect, vi, beforeEach } from 'vitest';

const { prisma, expireStaleOrders } = vi.hoisted(() => ({
  prisma: {
    edition: { aggregate: vi.fn(), updateMany: vi.fn() },
    game: { findMany: vi.fn() },
    $transaction: vi.fn(),
  },
  expireStaleOrders: vi.fn(),
}));

vi.mock('../lib/db', () => ({ prisma }));
vi.mock('../lib/orders', () => ({ expireStaleOrders }));

import { needsRenewal, renewFlashSale, PERCENTS, SALE_DAYS } from '../lib/flashSale';
import { isCronAuthorized } from '../lib/cron';
import { runMaintenance } from '../lib/maintenance';

const NOW = new Date('2026-12-29T00:00:00Z');
const inHours = (h) => new Date(NOW.getTime() + h * 3600_000);
const SAMPLE_DEV = 'Studio M\u1eabu';

beforeEach(() => {
  vi.resetAllMocks();
  prisma.edition.updateMany.mockImplementation((args) => ({ args }));
  prisma.$transaction.mockResolvedValue([]);
});

describe('needsRenewal', () => {
  it('renews when there is no active sale', () => {
    expect(needsRenewal(null, NOW)).toBe(true);
  });
  it('renews when the sale ends within 24 hours (boundary included)', () => {
    expect(needsRenewal(inHours(2), NOW)).toBe(true);
    expect(needsRenewal(inHours(24), NOW)).toBe(true);
  });
  it('waits while the sale has more than 24 hours left', () => {
    expect(needsRenewal(inHours(25), NOW)).toBe(false);
  });
});

describe('renewFlashSale', () => {
  it('does nothing while a sale is still running for more than 24 hours', async () => {
    prisma.edition.aggregate.mockResolvedValue({ _max: { saleEndsAt: inHours(48) } });
    const r = await renewFlashSale(prisma, NOW);
    expect(r).toMatchObject({ renewed: false, reason: 'active' });
    expect(prisma.game.findMany).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('clears old sales then discounts the top visible games in order, skipping sample games', async () => {
    prisma.edition.aggregate.mockResolvedValue({ _max: { saleEndsAt: null } });
    prisma.game.findMany.mockResolvedValue([
      { id: 10, developer: 'A' },
      { id: 11, developer: SAMPLE_DEV },
      { id: 12, developer: 'B' },
    ]);

    const r = await renewFlashSale(prisma, NOW);

    expect(r).toMatchObject({ renewed: true, games: 2 });
    expect(prisma.game.findMany.mock.calls[0][0].where.hidden).toBe(false);
    const ops = prisma.$transaction.mock.calls[0][0];
    expect(ops).toHaveLength(3);
    expect(ops[0].args.data).toEqual({ discountPercent: 0, saleEndsAt: null });
    const endsAt = new Date(NOW.getTime() + SALE_DAYS * 24 * 3600 * 1000);
    expect(ops[1].args).toEqual({ where: { gameId: 10 }, data: { discountPercent: PERCENTS[0], saleEndsAt: endsAt } });
    expect(ops[2].args).toEqual({ where: { gameId: 12 }, data: { discountPercent: PERCENTS[1], saleEndsAt: endsAt } });
  });

  it('renews when the running sale ends soon', async () => {
    prisma.edition.aggregate.mockResolvedValue({ _max: { saleEndsAt: inHours(10) } });
    prisma.game.findMany.mockResolvedValue([{ id: 1, developer: 'A' }]);
    expect(await renewFlashSale(prisma, NOW)).toMatchObject({ renewed: true });
  });

  it('never discounts more games than there are percentages', async () => {
    prisma.edition.aggregate.mockResolvedValue({ _max: { saleEndsAt: null } });
    prisma.game.findMany.mockResolvedValue(Array.from({ length: 20 }, (_, i) => ({ id: i + 1, developer: 'A' })));
    const r = await renewFlashSale(prisma, NOW);
    expect(r.games).toBe(PERCENTS.length);
    expect(prisma.$transaction.mock.calls[0][0]).toHaveLength(PERCENTS.length + 1);
  });

  it('leaves everything untouched when there are no candidate games', async () => {
    prisma.edition.aggregate.mockResolvedValue({ _max: { saleEndsAt: null } });
    prisma.game.findMany.mockResolvedValue([]);
    expect(await renewFlashSale(prisma, NOW)).toMatchObject({ renewed: false, reason: 'no-candidates' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe('isCronAuthorized', () => {
  it('accepts the exact bearer secret', () => {
    expect(isCronAuthorized('Bearer s3cret', 's3cret')).toBe(true);
  });
  it('rejects a wrong, partial or missing header', () => {
    expect(isCronAuthorized('Bearer nope', 's3cret')).toBe(false);
    expect(isCronAuthorized('s3cret', 's3cret')).toBe(false);
    expect(isCronAuthorized('Bearer s3cret!', 's3cret')).toBe(false);
    expect(isCronAuthorized(null, 's3cret')).toBe(false);
  });
  it('is closed when no secret is configured, even for an empty bearer', () => {
    expect(isCronAuthorized('Bearer undefined', undefined)).toBe(false);
    expect(isCronAuthorized('Bearer ', '')).toBe(false);
  });
});

describe('runMaintenance', () => {
  it('expires stale orders and checks the flash sale', async () => {
    prisma.edition.aggregate.mockResolvedValue({ _max: { saleEndsAt: inHours(72) } });
    const r = await runMaintenance(NOW);
    expect(expireStaleOrders).toHaveBeenCalledTimes(1);
    expect(r).toMatchObject({ expiredOrders: true, errors: [] });
    expect(r.flashSale).toMatchObject({ renewed: false });
  });

  it('still renews the flash sale when order expiry fails, and reports the error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expireStaleOrders.mockRejectedValue(new Error('db down'));
    prisma.edition.aggregate.mockResolvedValue({ _max: { saleEndsAt: null } });
    prisma.game.findMany.mockResolvedValue([{ id: 1, developer: 'A' }]);
    const r = await runMaintenance(NOW);
    expect(r.errors).toEqual(['expireStaleOrders']);
    expect(r.flashSale).toMatchObject({ renewed: true });
  });
});
