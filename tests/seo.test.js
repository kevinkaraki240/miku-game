import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({ findMany: vi.fn() }));
vi.mock('../lib/db', () => ({ prisma: { game: { findMany: mocks.findMany } } }));

import robots from '../app/robots';
import sitemap from '../app/sitemap';
import nextConfig from '../next.config.mjs';
import { SITE_URL } from '../lib/config';

beforeEach(() => {
  vi.resetAllMocks();
});

describe('SITE_URL', () => {
  it('không có dấu / ở cuối', () => {
    expect(SITE_URL.endsWith('/')).toBe(false);
  });
});

describe('robots', () => {
  it('trỏ tới sitemap và chặn API, admin, giỏ hàng', () => {
    const r = robots();
    expect(r.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    const { disallow } = r.rules[0];
    expect(disallow).toEqual(expect.arrayContaining(['/api/', '/admin', '/cart', '/checkout/']));
  });
});

describe('sitemap', () => {
  it('có trang chủ, danh mục và từng trang game', async () => {
    mocks.findMany.mockResolvedValue([{ slug: 'elden-ring' }, { slug: 'pixel-run' }]);
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toEqual(
      expect.arrayContaining([
        `${SITE_URL}/`,
        `${SITE_URL}/games`,
        `${SITE_URL}/games/elden-ring`,
        `${SITE_URL}/games/pixel-run`,
        `${SITE_URL}/chinh-sach-rieng-tu`,
      ]),
    );
  });

  it('vẫn trả các trang tĩnh khi database lỗi', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.findMany.mockRejectedValue(new Error('db down'));
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toEqual(
      ['/', '/games', '/lien-he', '/chinh-sach-rieng-tu', '/dieu-khoan', '/hoan-tien'].map((p) => `${SITE_URL}${p}`),
    );
    spy.mockRestore();
  });
});

describe('security headers', () => {
  it('áp dụng cho mọi đường dẫn với đủ các header cần thiết', async () => {
    const rules = await nextConfig.headers();
    expect(rules[0].source).toBe('/:path*');
    const keys = rules[0].headers.map((h) => h.key);
    expect(keys).toEqual(
      expect.arrayContaining(['X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'Permissions-Policy']),
    );
  });
});