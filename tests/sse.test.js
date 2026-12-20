import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { changeStream } from '../lib/sse';

const dec = new TextDecoder();
const opts = { intervalMs: 1000, maxMs: 5000 };

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-06-01T00:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

async function readChunk(reader) {
  const { value, done } = await reader.read();
  return done ? null : dec.decode(value);
}

describe('changeStream', () => {
  it('gửi sự kiện init ngay với giá trị hiện tại', async () => {
    const reader = changeStream({ read: async () => ({ s: 1 }), ...opts }).getReader();
    const chunk = await readChunk(reader);
    expect(chunk).toContain('event: init');
    expect(chunk).toContain('data: {"s":1}');
    expect(chunk).toContain('retry: 1000');
    await reader.cancel();
  });

  it('không gửi gì khi giá trị không đổi, chỉ gửi bye khi hết thời gian', async () => {
    const reader = changeStream({ read: async () => ({ s: 1 }), ...opts }).getReader();
    await readChunk(reader); // init
    const p = readChunk(reader);
    await vi.advanceTimersByTimeAsync(5000);
    const chunk = await p;
    expect(chunk).toContain('event: bye');
    expect(chunk).not.toContain('event: change');
  });

  it('gửi change khi giá trị đổi', async () => {
    const read = vi.fn().mockResolvedValueOnce({ s: 1 }).mockResolvedValueOnce({ s: 1 }).mockResolvedValue({ s: 2 });
    const reader = changeStream({ read, ...opts }).getReader();
    await readChunk(reader); // init
    const p = readChunk(reader);
    await vi.advanceTimersByTimeAsync(3000);
    const chunk = await p;
    expect(chunk).toContain('event: change');
    expect(chunk).toContain('data: {"s":2}');
    await reader.cancel();
  });

  it('tự đóng luồng sau maxMs', async () => {
    const reader = changeStream({ read: async () => ({ s: 1 }), ...opts }).getReader();
    await vi.advanceTimersByTimeAsync(6000);
    let text = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      text += dec.decode(value);
    }
    expect(text).toContain('event: init');
    expect(text).toContain('event: bye');
    expect(text).not.toContain('event: change');
  });

  it('gửi error rồi đóng khi hàm đọc dữ liệu lỗi', async () => {
    const reader = changeStream({ read: async () => { throw new Error('db down'); }, ...opts }).getReader();
    expect(await readChunk(reader)).toContain('event: error');
    expect(await readChunk(reader)).toBeNull();
  });

  it('dừng khi client ngắt kết nối (abort)', async () => {
    const ac = new AbortController();
    const reader = changeStream({ read: async () => ({ s: 1 }), signal: ac.signal, ...opts }).getReader();
    await readChunk(reader); // init
    ac.abort();
    expect(await readChunk(reader)).toBeNull();
  });
});