// Dùng: node scripts/import-upcoming.js [--apply]
// Mặc định chỉ liệt kê các game SẮP RA MẮT thật từ RAWG, không ghi gì vào DB.
// --apply nhập tối đa 4 game đó (ngày phát hành lấy từ RAWG, không bịa).
const { PrismaClient } = require('@prisma/client');
const { addEditions } = require('../prisma/helpers');

const prisma = new PrismaClient();
const KEY = process.env.RAWG_API_KEY;
const PLATFORM_MAP = { pc: 'STEAM', playstation4: 'PS4', playstation5: 'PS5' };
const LIMIT = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(path) {
  const sep = path.includes('?') ? '&' : '?';
  const res = await fetch(`https://api.rawg.io/api${path}${sep}key=${KEY}`);
  if (!res.ok) throw new Error(`RAWG ${res.status} tại ${path}`);
  return res.json();
}

async function main() {
  if (!KEY) throw new Error('Thiếu RAWG_API_KEY trong .env');
  const apply = process.argv[2] === '--apply';
  const now = new Date();
  const day = (d) => d.toISOString().slice(0, 10);
  const from = new Date(now.getTime() + 86400000);
  const to = new Date(now.getTime() + 365 * 86400000);

  const list = await api(
    `/games?platforms=4,18,187&dates=${day(from)},${day(to)}&ordering=-added&page_size=40`,
  );

  const picked = [];
  for (const g of list.results) {
    if (picked.length >= LIMIT) break;
    if (!g.released || new Date(g.released) <= now) continue;
    if (!g.background_image) continue;
    const platforms = [...new Set((g.platforms || []).map((p) => PLATFORM_MAP[p.platform.slug]).filter(Boolean))];
    if (!platforms.length) continue;
    if (await prisma.game.findUnique({ where: { slug: g.slug } })) continue;
    picked.push({ g, platforms });
  }

  console.log(`Chế độ: ${apply ? 'APPLY' : 'XEM TRƯỚC'}. Khoảng ngày: ${day(from)} đến ${day(to)}`);
  if (!picked.length) {
    console.log('Không tìm thấy game phù hợp.');
    return;
  }
  for (const { g, platforms } of picked) {
    console.log(`- ${g.name} | ra mắt ${g.released} | ${platforms.join(', ')} | ${g.slug}`);
  }
  if (!apply) {
    console.log('CHƯA GHI GÌ. Chạy lại với --apply để nhập các game trên.');
    return;
  }

  for (const { g, platforms } of picked) {
    const detail = await api(`/games/${g.id}`);
    await sleep(200);
    const game = await prisma.game.create({
      data: {
        slug: g.slug,
        title: g.name,
        description: (detail.description_raw || '').slice(0, 2000),
        coverUrl: g.background_image,
        backgroundUrl: g.background_image,
        screenshots: JSON.stringify((g.short_screenshots || []).map((s) => s.image)),
        genres: (g.genres || []).map((x) => x.name).join(','),
        developer: detail.developers?.[0]?.name ?? null,
        releaseDate: new Date(g.released),
        rating: g.rating || 0,
      },
    });
    await addEditions(prisma, game.id, platforms);
    console.log(`+ ${g.name} [${platforms.join(', ')}]`);
  }
  console.log(`Đã thêm ${picked.length} game sắp ra mắt.`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());