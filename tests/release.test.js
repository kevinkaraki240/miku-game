import { describe, it, expect } from 'vitest';
import { isUnreleased } from '../lib/release';

const now = new Date('2026-12-22T00:00:00Z');

describe('isUnreleased', () => {
  it('ngày phát hành ở tương lai là chưa phát hành', () => {
    expect(isUnreleased({ releaseDate: new Date('2026-12-31T00:00:00Z') }, now)).toBe(true);
  });

  it('ngày phát hành đã qua là đã phát hành', () => {
    expect(isUnreleased({ releaseDate: new Date('2015-05-19T00:00:00Z') }, now)).toBe(false);
  });

  it('nhận cả chuỗi ISO (dữ liệu đã qua JSON)', () => {
    expect(isUnreleased({ releaseDate: '2027-02-23T00:00:00.000Z' }, now)).toBe(true);
  });

  it('không có ngày phát hành thì coi như đã phát hành', () => {
    expect(isUnreleased({ releaseDate: null }, now)).toBe(false);
    expect(isUnreleased({}, now)).toBe(false);
  });

  it('không có game thì không chặn', () => {
    expect(isUnreleased(null, now)).toBe(false);
    expect(isUnreleased(undefined, now)).toBe(false);
  });
});