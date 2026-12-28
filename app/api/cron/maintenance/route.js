import { handle, ok, HttpError } from '@/lib/http';
import { isCronAuthorized } from '@/lib/cron';
import { runMaintenance } from '@/lib/maintenance';

export const dynamic = 'force-dynamic';

// Called daily by Vercel Cron (see vercel.json). Needs the CRON_SECRET env var.
export const GET = handle(async (request) => {
  if (!isCronAuthorized(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    throw new HttpError(401, 'Unauthorized');
  }
  const result = await runMaintenance();
  return ok(result, result.errors.length ? 500 : 200);
});
