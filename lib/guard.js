import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { jwtVerify } from 'jose';
import { COOKIE } from './auth';

// Chặn sớm ở máy chủ cho các trang riêng tư. Chỉ kiểm tra chữ ký token (không truy vấn DB);
// quyền thật sự vẫn do các API kiểm tra bằng requireUser/requireAdmin.
export async function requirePageUser(nextPath, { admin = false } = {}) {
  const token = (await cookies()).get(COOKIE)?.value;
  let payload = null;
  if (token) {
    try {
      ({ payload } = await jwtVerify(token, new TextEncoder().encode(process.env.JWT_SECRET)));
    } catch {
      payload = null;
    }
  }
  // redirect() ném một lỗi đặc biệt của Next, nên phải gọi ngoài try/catch
  if (!payload) redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : '/login');
  if (admin && payload.role !== 'ADMIN') redirect('/');
  return payload;
}