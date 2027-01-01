import * as Sentry from '@sentry/nextjs';

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

// Khong co DSN (dev, CI, test) thi Sentry tu tat, khong gui gi ca.
Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  sendDefaultPii: false,
});