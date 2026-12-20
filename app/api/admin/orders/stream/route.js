import { prisma } from '@/lib/db';
import { handle } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { changeStream, SSE_HEADERS } from '@/lib/sse';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export const GET = handle(async (request) => {
  await requireAdmin(request);

  const stream = changeStream({
    signal: request.signal,
    read: async () => {
      const [byStatus, latest] = await Promise.all([
        prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
        prisma.order.aggregate({ _max: { id: true } }),
      ]);
      // Sắp xếp để chuỗi so sánh luôn ổn định giữa các lần hỏi
      const counts = Object.fromEntries(
        byStatus.sort((a, b) => a.status.localeCompare(b.status)).map((g) => [g.status, g._count._all]),
      );
      return { latestId: latest._max.id, counts };
    },
  });
  return new Response(stream, { headers: SSE_HEADERS });
});