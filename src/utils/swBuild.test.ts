import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cacheVersion, stampServiceWorker } from './swBuild';

const SERVICE_WORKER_SOURCE = readFileSync('public/sw.js', 'utf8');

describe('cacheVersion', () => {
  it('shortens the build clock and adds the commit', () => {
    expect(cacheVersion(new Date(2026, 11, 8, 14, 5, 33), 'd92453e')).toBe(
      'v20261208140533-d92453e'
    );
  });

  it('gives two builds of one commit their own version', () => {
    expect(cacheVersion(new Date(2026, 11, 8, 14, 5, 33), 'd92453e')).not.toBe(
      cacheVersion(new Date(2026, 11, 8, 14, 5, 34), 'd92453e')
    );
  });

  it('still says something when the build knows no commit', () => {
    expect(cacheVersion(new Date(2026, 11, 8, 14, 5, 33), '')).toBe(
      'v20261208140533-unknown'
    );
  });

  it('drops characters that would break the script', () => {
    expect(cacheVersion(new Date(2026, 11, 8, 14, 5, 33), "a'b;c")).toBe(
      'v20261208140533-abc'
    );
  });
});

describe('stampServiceWorker', () => {
  it('replaces the version line of the real public/sw.js and nothing else', () => {
    const stamped = stampServiceWorker(SERVICE_WORKER_SOURCE, 'v20261208140533-d92453e');

    expect(stamped).toBe(
      SERVICE_WORKER_SOURCE.replace(
        "var CACHE_VERSION = 'v1';",
        "var CACHE_VERSION = 'v20261208140533-d92453e';"
      )
    );
  });

  it('leaves a worker whose version did not move alone', () => {
    expect(stampServiceWorker(SERVICE_WORKER_SOURCE, 'v1')).toBe(SERVICE_WORKER_SOURCE);
  });

  it('refuses a worker it cannot stamp instead of shipping the old version', () => {
    expect(() => stampServiceWorker("self.addEventListener('install', () => {});", 'v1')).toThrow(
      /CACHE_VERSION/
    );
  });
});
