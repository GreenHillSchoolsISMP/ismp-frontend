import { describe, expect, it } from 'vitest';
import { formatAnswer } from './officerQueue';

describe('formatAnswer', () => {
  it('shows a date and time the way a person reads it', () => {
    const shown = formatAnswer({ type: 'datetime-local', value: '2026-12-03T11:00' });

    expect(shown).not.toContain('T11:00');
    expect(shown).toMatch(/2026/);
    expect(shown).toMatch(/11:00/);
  });

  it('shows a plain date as a date', () => {
    const shown = formatAnswer({ type: 'date', value: '2026-12-03' });

    expect(shown).toMatch(/2026/);
    expect(shown).not.toBe('2026-12-03');
  });

  it('leaves every other answer, and anything it cannot read, as it was', () => {
    expect(formatAnswer({ type: 'text', value: 'Computer lab 1' })).toBe('Computer lab 1');
    expect(formatAnswer({ type: 'number', value: '30' })).toBe('30');
    expect(formatAnswer({ type: 'datetime-local', value: 'tomorrow' })).toBe('tomorrow');
    expect(formatAnswer({ type: 'datetime-local', value: '' })).toBe('');
  });
});
