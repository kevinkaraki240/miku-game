import { requirePageUser } from '@/lib/guard';

export const metadata = { robots: { index: false, follow: false } };

export default async function Layout({ children }) {
  await requirePageUser('/wishlist');
  return children;
}