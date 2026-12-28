import { timingSafeEqual } from 'node:crypto';

// Vercel Cron sends "Authorization: Bearer <CRON_SECRET>". No secret configured = always closed.
export function isCronAuthorized(authHeader, secret) {
  if (!secret || !authHeader) return false;
  const a = Buffer.from(authHeader);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}
