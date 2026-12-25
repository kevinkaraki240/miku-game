import { handle, ok } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { refundOrder } from '@/lib/payments';

export const POST = handle(async (request, { params }) => {
  await requireAdmin(request);
  return ok(await refundOrder(Number((await params).id)));
});
