/**
 * The service worker's cache version, stamped while the build runs.
 *
 * `public/sw.js` is copied into the build verbatim, so a deploy that only
 * changes the app would ship a byte-identical worker: the browser would compare
 * it with the stored copy, decide nothing changed and keep the old one forever.
 * Stamping the version with this build's clock and commit makes every deploy a
 * different file, which is what makes the browser install the new worker.
 */

const CACHE_VERSION_LINE = /var CACHE_VERSION = '[^']*';/;

/** The moment the build started as `20261208140533`; seconds keep two builds apart. */
function clockStamp(buildTime: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return (
    `${buildTime.getFullYear()}${pad(buildTime.getMonth() + 1)}${pad(buildTime.getDate())}` +
    `${pad(buildTime.getHours())}${pad(buildTime.getMinutes())}${pad(buildTime.getSeconds())}`
  );
}

/** `2026-12-08 14:05:33` + `d92453e` -> `v20261208140533-d92453e`. */
export function cacheVersion(buildTime: Date, commit: string): string {
  const clock = clockStamp(buildTime);
  // The commit comes from a build arg, so keep it to characters that are safe
  // inside a JavaScript string literal.
  const stamp = commit.replace(/[^A-Za-z0-9_-]/g, '') || 'unknown';
  return `v${clock}-${stamp}`;
}

/**
 * Returns `source` with `var CACHE_VERSION = '...';` set to `version`.
 * Throws rather than silently shipping an unstamped worker.
 */
export function stampServiceWorker(source: string, version: string): string {
  if (!CACHE_VERSION_LINE.test(source)) {
    throw new Error("public/sw.js has no `var CACHE_VERSION = '...'` line to stamp");
  }
  return source.replace(CACHE_VERSION_LINE, `var CACHE_VERSION = '${version}';`);
}
