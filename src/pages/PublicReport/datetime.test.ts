import { describe, it, expect } from 'vitest';
import { isoFromLocalDateTime, maxLocalDateTime } from './datetime';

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

describe('isoFromLocalDateTime', () => {
  it('turns what the input holds into the instant it names', () => {
    const value = isoFromLocalDateTime('2026-10-25T14:07');

    expect(value).toBe(new Date(2026, 9, 25, 14, 7).toISOString());
    expect(value).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it('reads the string as the wall clock of this machine', () => {
    expect(new Date(isoFromLocalDateTime('2026-01-01T00:30')).getHours()).toBe(
      0
    );
  });

  it('hands back what it was given when it cannot be read', () => {
    expect(isoFromLocalDateTime('')).toBe('');
    expect(isoFromLocalDateTime('not a date')).toBe('not a date');
  });
});
