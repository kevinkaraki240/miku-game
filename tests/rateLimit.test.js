import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { rateLimit } from '../lib/rateLimit';
import { HttpError } from '../lib/http';

let n = 0;
const newKey = () => `test-key-${++n}`; // mỗi test một key riêng vì bộ đếm lưu trong bộ nhớ

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-06-01T00:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('rateLimit', () => {
  it('cho phép tối đa 5 lần mặc định', () => {
    const key = newKey();
    for (let i = 0; i < 5; i++) expect(() => rateLimit(key)).not.toThrow();
  });

  it('lần thứ 6 trong cùng một phút bị chặn', () => {
    const key = newKey();
    for (let i = 0; i < 5; i++) rateLimit(key);

    let err;
    try {
      rateLimit(key);
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(HttpError);
    expect(err.message).toMatch(/Thử quá nhiều lần/);
  });

  it('hết cửa sổ thời gian thì được thử lại', () => {
    const key = newKey();
    for (let i = 0; i < 5; i++) rateLimit(key);
    vi.advanceTimersByTime(60_001);
    expect(() => rateLimit(key)).not.toThrow();
  });

  it('các key khác nhau không ảnh hưởng nhau', () => {
    const a = newKey();
    const b = newKey();
    for (let i = 0; i < 5; i++) rateLimit(a);
    expect(() => rateLimit(a)).toThrow();
    expect(() => rateLimit(b)).not.toThrow();
  });

  it('theo đúng giới hạn và cửa sổ truyền vào', () => {
    const key = newKey();
    rateLimit(key, 2, 1000);
    rateLimit(key, 2, 1000);
    expect(() => rateLimit(key, 2, 1000)).toThrow();
    vi.advanceTimersByTime(1001);
    expect(() => rateLimit(key, 2, 1000)).not.toThrow();
  });

  it('lần bị chặn không làm kéo dài thời gian khóa', () => {
    const key = newKey();
    rateLimit(key, 1, 1000);
    vi.advanceTimersByTime(500);
    expect(() => rateLimit(key, 1, 1000)).toThrow(); // bị chặn, không ghi nhận thêm lần thử
    vi.advanceTimersByTime(501); // tổng 1001ms kể từ lần thành công đầu
    expect(() => rateLimit(key, 1, 1000)).not.toThrow();
  });
});