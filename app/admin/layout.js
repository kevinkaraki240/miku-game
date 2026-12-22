import AdminShell from '@/components/admin/AdminShell';
import { requirePageUser } from '@/lib/guard';

export const metadata = { title: 'Quản trị', robots: { index: false, follow: false } };

export default async function AdminLayout({ children }) {
  await requirePageUser('/admin', { admin: true });
  return <AdminShell>{children}</AdminShell>;
}