import { requirePageUser } from '@/lib/guard';

export const metadata = { robots: { index: false, follow: false } };

export default async function Layout({ children, params }) {
  const { id } = await params;
  await requirePageUser(`/checkout/${encodeURIComponent(id)}`);
  return children;
}