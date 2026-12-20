const encoder = new TextEncoder();

export const SSE_HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
};

/**
 * Tạo luồng SSE: cứ intervalMs lại gọi read(); gửi "init" lần đầu, "change" khi giá trị đổi.
 * Tự đóng sau maxMs (hàm serverless không sống mãi); EventSource ở trình duyệt sẽ tự nối lại.
 */
export function changeStream({ read, intervalMs = 2000, maxMs = 25_000, signal }) {
  let timer;
  let closed = false;

  return new ReadableStream({
    async start(controller) {
      const send = (event, data, prefix = '') => {
        controller.enqueue(encoder.encode(`${prefix}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };
      const close = () => {
        if (closed) return;
        closed = true;
        clearTimeout(timer);
        try {
          controller.close();
        } catch {}
      };
      signal?.addEventListener('abort', close, { once: true });

      const startedAt = Date.now();
      let last;

      const tick = async () => {
        if (closed) return;
        try {
          const value = await read();
          if (closed) return;
          const json = JSON.stringify(value);
          if (last === undefined) send('init', value, 'retry: 1000\n');
          else if (json !== last) send('change', value);
          last = json;
        } catch {
          if (!closed) send('error', { message: 'stream error' });
          close();
          return;
        }
        if (Date.now() - startedAt >= maxMs) {
          send('bye', {});
          close();
          return;
        }
        timer = setTimeout(tick, intervalMs);
      };

      await tick();
    },
    cancel() {
      closed = true;
      clearTimeout(timer);
    },
  });
}