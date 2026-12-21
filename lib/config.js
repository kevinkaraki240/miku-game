export const BRAND = {
  name: 'Miku Game',
  tagline: 'Game Steam và PlayStation, một nơi duy nhất',
  currency: 'VND',
};
export const ORDER_TTL_MINUTES = 15;   // đơn chờ thanh toán tối đa 15 phút
export const POINTS_PER_VND = 10000;   // cứ 10.000đ được 1 điểm
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://miku-game-seven.vercel.app').replace(/\/$/, '');
