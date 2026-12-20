import { prisma } from '@/lib/db';
import { handle, HttpError } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import { changeStream, SSE_HEADERS } from '@/lib/sse';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export const GET = handle(async (request, { params }) => {
  const user = await requireUser(request);
  const orderId = Number((await params).id);
  if (!Number.isInteger(orderId)) throw new HttpError(400, 'Mã đơn không hợp lệ');

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { userId: true },
  });
  // Không lộ việc đơn của người khác có tồn tại hay không
  if (!order || (order.userId !== user.id && user.role !== 'ADMIN')) {
    throw new HttpError(404, 'Không tìm thấy đơn hàng');
  }

  const stream = changeStream({
    signal: request.signal,
    read: async () => {
      const o = await prisma.order.findUnique({ where: { id: orderId }, select: { status: true } });
      return { status: o?.status ?? null };
    },
  });
  return new Response(stream, { headers: SSE_HEADERS });
});