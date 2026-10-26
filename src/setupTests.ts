import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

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