import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";
import { vi } from "vitest";

// Slow machines and busy CI runners need longer than the 1s default
// before findBy... and waitFor give up.
configure({ asyncUtilTimeout: 5000 });

// jsdom does not implement these, but the responsive UI relies on them.
if (!window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

// jsdom logs "not implemented" for scrolling, so always replace it.
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;

// The auth service is never running while tests execute. Answer its "who is
// signed in?" call here so that rendering the provider never opens a real
// connection, and so the answer arrives immediately instead of after teardown.
// 503 keeps the app on the same path it took when the request simply failed
// (stored data, no redirect); tests that need another answer stub `fetch`.
const nativeFetch = globalThis.fetch;
const AUTH_ME_URL = /\/auth\/me\/?$/;

globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  const url =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url;
  if (!AUTH_ME_URL.test(url)) return nativeFetch(input, init);
  return Promise.resolve({
    ok: false,
    status: 503,
    json: async () => ({}),
  } as Response);
}) as typeof globalThis.fetch;