import AuthForm from '@/components/AuthForm';
import { safeNext } from '@/lib/safeNext';

export const metadata = { title: 'Đăng ký', robots: { index: false, follow: true } };

export default async function RegisterPage({ searchParams }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp?.next) ? sp.next[0] : sp?.next;
  return <AuthForm mode="register" next={safeNext(raw ?? null)} />;
}