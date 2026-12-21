import { SITE_URL } from '../lib/config';

export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // Trang riêng tư và API không cần công cụ tìm kiếm lập chỉ mục
        disallow: ['/api/', '/admin', '/account', '/cart', '/checkout/', '/pay/', '/wishlist'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}