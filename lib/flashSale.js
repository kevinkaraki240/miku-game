// Flash sale rules shared by the cron job. (scripts/set-flash-sale.js is the manual CLI version.)
export const PERCENTS = [30, 25, 40, 20, 50, 35, 15, 45];
export const SALE_DAYS = 7;
export const RENEW_BEFORE_HOURS = 24;
const SAMPLE_DEV = 'Studio M\u1eabu';

// Renew when there is no active sale, or the latest one ends within RENEW_BEFORE_HOURS.
export function needsRenewal(latestEnd, now = new Date(), hours = RENEW_BEFORE_HOURS) {
  if (!latestEnd) return true;
  return latestEnd.getTime() - now.getTime() <= hours * 3600_000;
}

export async function renewFlashSale(prisma, now = new Date()) {
  const active = await prisma.edition.aggregate({
    where: { discountPercent: { gt: 0 }, saleEndsAt: { gt: now } },
    _max: { saleEndsAt: true },
  });
  const latestEnd = active._max.saleEndsAt;
  if (!needsRenewal(latestEnd, now)) return { renewed: false, reason: 'active', latestEnd };

  const candidates = await prisma.game.findMany({
    where: {
      hidden: false,
      OR: [{ releaseDate: null }, { releaseDate: { lte: now } }],
      editions: { some: { priceVnd: { gt: 0 } } },
    },
    orderBy: [{ rating: 'desc' }, { id: 'asc' }],
    take: 60,
    select: { id: true, developer: true },
  });
  const picked = candidates.filter((g) => g.developer !== SAMPLE_DEV).slice(0, PERCENTS.length);
  if (!picked.length) return { renewed: false, reason: 'no-candidates' };

  const endsAt = new Date(now.getTime() + SALE_DAYS * 24 * 3600 * 1000);
  await prisma.$transaction([
    prisma.edition.updateMany({
      where: { OR: [{ discountPercent: { gt: 0 } }, { saleEndsAt: { not: null } }] },
      data: { discountPercent: 0, saleEndsAt: null },
    }),
    ...picked.map((g, i) =>
      prisma.edition.updateMany({
        where: { gameId: g.id },
        data: { discountPercent: PERCENTS[i], saleEndsAt: endsAt },
      }),
    ),
  ]);
  return { renewed: true, games: picked.length, endsAt };
}
