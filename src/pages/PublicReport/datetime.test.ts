import { describe, it, expect } from 'vitest';
import { maxLocalDateTime } from './datetime';

describe('maxLocalDateTime', () => {
  it('formats the moment the way a datetime-local input expects', () => {
    expect(maxLocalDateTime(new Date(2026, 9, 25, 14, 7, 42))).toBe(
      '2026-10-25T14:07'
    );
  });

  it('keeps the time local rather than shifting it to UTC', () => {
    const local = new Date(2026, 0, 1, 0, 30);

    expect(maxLocalDateTime(local)).toBe('2026-01-01T00:30');
  });

  it('drops seconds and everything after them', () => {
    const value = maxLocalDateTime(new Date(2026, 4, 9, 23, 59, 59, 900));

    expect(value).toBe('2026-05-09T23:59');
    expect(value).toHaveLength(16);
  });
});
