// Dùng: node scripts/set-flash-sale.js [--dry | --apply | --clear]
// --dry   (mặc định) chỉ liệt kê, không ghi gì
// --apply đặt giảm giá cho 8 game thật có rating cao nhất, kết thúc sau 7 ngày
// --clear gỡ mọi đợt giảm giá (discountPercent = 0, saleEndsAt = null)
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const PERCENTS = [30, 25, 40, 20, 50, 35, 15, 45];
const DAYS = 7;
const SAMPLE_DEV = 'Studio Mẫu';

async function main() {
  const mode = process.argv[2] || '--dry';
  if (!['--dry', '--apply', '--clear'].includes(mode)) {
    throw new Error('Tham số phải là --dry, --apply hoặc --clear');
  }
  const now = new Date();

  if (mode === '--clear') {
    const res = await prisma.edition.updateMany({
      where: { OR: [{ discountPercent: { gt: 0 } }, { saleEndsAt: { not: null } }] },
      data: { discountPercent: 0, saleEndsAt: null },
    });
    console.log(`Đã gỡ giảm giá của ${res.count} edition.`);
    return;
  }

  const candidates = await prisma.game.findMany({
    where: { hidden: false, OR: [{ releaseDate: null }, { releaseDate: { lte: now } }], editions: { some: { priceVnd: { gt: 0 } } } },
    orderBy: [{ rating: 'desc' }, { id: 'asc' }],
    take: 60,
    include: { editions: { orderBy: { platform: 'asc' } } },
  });
  const picked = candidates.filter((g) => g.developer !== SAMPLE_DEV).slice(0, PERCENTS.length);
  const endsAt = new Date(now.getTime() + DAYS * 24 * 3600 * 1000);

  console.log(`Chế độ: ${mode}. Đợt giảm giá kết thúc: ${endsAt.toISOString()}`);
  picked.forEach((g, i) => {
    const p = PERCENTS[i];
    console.log(`#${g.id} ${g.title} (rating ${g.rating}) giảm ${p}%`);
    for (const e of g.editions) {
      const after = Math.round((e.priceVnd * (100 - p)) / 100);
      console.log(`    ${e.platform.padEnd(6)} ${e.priceVnd} -> ~${after}`);
    }
  });

  if (mode === '--apply') {
    await prisma.$transaction(
      picked.map((g, i) =>
        prisma.edition.updateMany({
          where: { gameId: g.id },
          data: { discountPercent: PERCENTS[i], saleEndsAt: endsAt },
        }),
      ),
    );
    console.log(`Đã đặt giảm giá cho ${picked.length} game.`);
  } else {
    console.log('CHƯA GHI GÌ. Chạy lại với --apply để áp dụng.');
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());