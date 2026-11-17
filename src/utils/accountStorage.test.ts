import { afterEach, describe, expect, it } from 'vitest';
import { ACCOUNT_STORAGE_KEYS, clearAccountData } from './accountStorage';

afterEach(() => {
  window.localStorage.clear();
});

describe('clearAccountData', () => {
  it('removes every record kept about the person', () => {
    for (const key of ACCOUNT_STORAGE_KEYS) window.localStorage.setItem(key, 'x');

    clearAccountData();

    for (const key of ACCOUNT_STORAGE_KEYS) {
      expect(window.localStorage.getItem(key)).toBeNull();
    }
  });

  it('keeps what belongs to the device, not the person', () => {
    window.localStorage.setItem('ismp.theme', 'dark');
    window.localStorage.setItem('ismp.settings', '{}');
    window.localStorage.setItem('ismp.public-settings', '{}');

    clearAccountData();

    expect(window.localStorage.getItem('ismp.theme')).toBe('dark');
    expect(window.localStorage.getItem('ismp.settings')).toBe('{}');
    expect(window.localStorage.getItem('ismp.public-settings')).toBe('{}');
  });

  it('does not throw when there is nothing stored', () => {
    expect(() => clearAccountData()).not.toThrow();
  });
});
