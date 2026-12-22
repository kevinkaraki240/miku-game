import AuthForm from '@/components/AuthForm';
import { safeNext } from '@/lib/safeNext';

export const metadata = { title: 'Đăng nhập', robots: { index: false, follow: true } };

export default async function LoginPage({ searchParams }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp?.next) ? sp.next[0] : sp?.next;
  return <AuthForm mode="login" next={safeNext(raw ?? null)} />;
}