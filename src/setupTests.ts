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