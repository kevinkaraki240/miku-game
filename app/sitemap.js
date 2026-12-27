import { prisma } from '../lib/db';
import { SITE_URL } from '../lib/config';

export const revalidate = 3600; // làm mới mỗi giờ

export default async function sitemap() {
  const now = new Date();
  const pages = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/games`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    ...['lien-he', 'chinh-sach-rieng-tu', 'dieu-khoan', 'hoan-tien'].map((p) => ({
      url: `${SITE_URL}/${p}`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.3,
    })),
  ];

  let games = [];
  try {
    games = await prisma.game.findMany({ where: { hidden: false }, select: { slug: true } });
  } catch (e) {
    // Không để lỗi database làm hỏng cả sitemap: vẫn trả các trang tĩnh
    console.error('sitemap: không tải được danh sách game', e);
  }

  return [
    ...pages,
    ...games.map((g) => ({
      url: `${SITE_URL}/games/${g.slug}`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.7,
    })),
  ];
}