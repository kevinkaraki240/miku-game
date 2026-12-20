import { describe, it, expect } from 'vitest';
import { safeNext } from '../lib/safeNext';

describe('safeNext', () => {
  it.each([
    ['/'],
    ['/games'],
    ['/games?platform=STEAM'],
    ['/checkout/12'],
  ])('giữ nguyên đường dẫn nội bộ %s', (value) => {
    expect(safeNext(value)).toBe(value);
  });

  it.each([
    ['//evil.com'],
    ['//evil.com/path'],
    ['https://evil.com'],
    ['http://evil.com'],
    ['javascript:alert(1)'],
    ['evil.com'],
    ['/\\evil.com'],
    ['\\evil.com'],
    [''],
  ])('chặn giá trị nguy hiểm %s', (value) => {
    expect(safeNext(value)).toBe('/');
  });

  it.each([[undefined], [null], [123], [{}], [['/games']]])('trả về "/" khi không phải chuỗi (%j)', (value) => {
    expect(safeNext(value)).toBe('/');
  });
});