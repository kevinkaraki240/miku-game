import { describe, it, expect, vi } from 'vitest';
import { memoTtl } from '../lib/memo';

describe('memoTtl', () => {
  it('chỉ gọi lại hàm gốc khi đã hết hạn', async () => {
    let t = 0;
    const fn = vi.fn(async () => ({ lan: fn.mock.calls.length }));
    const get = memoTtl(fn, 1000, () => t);

    const a = await get();
    t = 999;
    const b = await get();
    expect(b).toBe(a);
    expect(fn).toHaveBeenCalledTimes(1);

    t = 1000;
    const c = await get();
    expect(fn).toHaveBeenCalledTimes(2);
    expect(c).not.toBe(a);
  });

  it('các lời gọi đồng thời dùng chung một lần tải', async () => {
    let resolve;
    const fn = vi.fn(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
    const get = memoTtl(fn, 1000, () => 0);
    const p1 = get();
    const p2 = get();
    resolve('x');
    expect(await p1).toBe('x');
    expect(await p2).toBe('x');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('không lưu lỗi: lần gọi sau thử lại', async () => {
    const fn = vi.fn().mockRejectedValueOnce(new Error('db down')).mockResolvedValueOnce('ok');
    const get = memoTtl(fn, 1000, () => 0);
    await expect(get()).rejects.toThrow('db down');
    expect(await get()).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(2);
  });
});