import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The installable-app files live in `public/`, outside the TypeScript build and
 * outside any component, so they are checked here as the plain files a browser
 * and a service worker will actually read.
 */

const MANIFEST_PATH = 'public/manifest.webmanifest';
const SERVICE_WORKER_PATH = 'public/sw.js';

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

interface Manifest {
  name: string;
  short_name: string;
  description: string;
  start_url: string;
  scope: string;
  display: string;
  orientation: string;
  background_color: string;
  theme_color: string;
  icons: ManifestIcon[];
}

function readManifest(): Manifest {
  return JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')) as Manifest;
}

describe('manifest.webmanifest', () => {
  it('is JSON with the fields Chrome and iOS install from', () => {
    const manifest = readManifest();

    expect(manifest.name).toBe('GreenHill ISMP');
    expect(manifest.short_name).toBe('ISMP');
    expect(manifest.description).toBe('GreenHill Incident and Service Management Platform');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.orientation).toBe('any');
    // Matches --bg-app in src/index.css.
    expect(manifest.background_color).toBe('#f8f9fa');
    // Matches --brand (the header band colour) in src/index.css.
    expect(manifest.theme_color).toBe('#1b365d');
  });

  it('declares a 192 and a 512 icon for any purpose and a 512 maskable icon', () => {
    const { icons } = readManifest();

    expect(icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sizes: '192x192', type: 'image/png', purpose: 'any' }),
        expect.objectContaining({ sizes: '512x512', type: 'image/png', purpose: 'any' }),
        expect.objectContaining({ sizes: '512x512', type: 'image/png', purpose: 'maskable' }),
      ])
    );
  });

  it('points at icon files that exist in public/', () => {
    for (const icon of readManifest().icons) {
      // `src` is a root-relative URL, so it maps straight onto the public folder.
      expect(existsSync(`public${icon.src}`), `${icon.src} is missing`).toBe(true);
    }
  });
});

interface SwRequest {
  url?: string;
  mode?: string;
  credentials?: string;
  destination?: string;
  headers?: { get: (name: string) => string | null };
}

interface SwApi {
  CACHE_NAME: string;
  routeFor: (request: SwRequest, href?: string) => string;
  isNeverCachedPath: (pathname: string) => boolean;
}

interface SwScope {
  location: { href: string; origin: string };
  addEventListener: () => void;
  ISMP_SW?: SwApi;
}

/** Runs public/sw.js against a stand-in worker scope, as the worker would see it. */
function loadServiceWorker(): SwApi {
  const scope: SwScope = {
    location: { href: 'https://ismp.example.test/', origin: 'https://ismp.example.test' },
    addEventListener: () => undefined,
  };

  const run = new Function('self', readFileSync(SERVICE_WORKER_PATH, 'utf8')) as (
    self: SwScope
  ) => void;
  run(scope);

  if (!scope.ISMP_SW) throw new Error('public/sw.js exposes no ISMP_SW route decision');
  return scope.ISMP_SW;
}

describe('public/sw.js route decisions', () => {
  const sw = loadServiceWorker();

  it('is versioned, so a new deploy replaces the old cache', () => {
    expect(sw.CACHE_NAME).toMatch(/-v\d+$/);
  });

  it('never caches API, sign-in, callback or OAuth traffic', () => {
    const paths = [
      '/api/v1/incidents/',
      '/api/',
      '/api',
      '/callback',
      '/callback?code=abc&state=xyz',
      '/signin',
      '/o/authorize/',
      '/o/',
    ];

    // Whatever the browser says about the request, these must reach the network.
    const requests: SwRequest[] = [
      { mode: 'navigate', credentials: 'include' },
      { mode: 'cors', credentials: 'same-origin' },
      { mode: 'no-cors', credentials: 'omit' },
    ];

    for (const path of paths) {
      for (const request of requests) {
        expect(
          sw.routeFor(request, `https://ismp.example.test${path}`),
          `${request.mode} ${path} must not be cached`
        ).toBe('bypass');
      }
    }
  });

  it('never caches a request that carries credentials', () => {
    const authorised: SwRequest = {
      mode: 'cors',
      credentials: 'omit',
      headers: { get: (name) => (name.toLowerCase() === 'authorization' ? 'Bearer token' : null) },
    };

    expect(sw.routeFor(authorised, 'https://ismp.example.test/tickets')).toBe('bypass');
  });

  it('treats a page navigation as network-first', () => {
    expect(
      sw.routeFor({ mode: 'navigate', credentials: 'include' }, 'https://ismp.example.test/tickets')
    ).toBe('navigation');
  });

  it('caches only the hashed build output under /assets/', () => {
    expect(
      sw.routeFor(
        { mode: 'no-cors', credentials: 'same-origin' },
        'https://ismp.example.test/assets/index-a1b2c3.js'
      )
    ).toBe('asset');
    expect(
      sw.routeFor(
        { mode: 'cors', credentials: 'same-origin' },
        'https://ismp.example.test/manifest.webmanifest'
      )
    ).toBe('bypass');
  });

  it('never caches the public certificate pages or their API', () => {
    const paths = [
      '/verify/abc123',
      '/verify/abc123/',
      '/verify/abc123/photos',
      '/verify/abc123/photos/',
      '/verify/abc123/signatures/officer/image/',
      '/api/v1/public/certificates/abc123/',
      '/api/v1/public/certificates/abc123/photos/',
    ];

    // A certificate link has to be read fresh every time: one switched off, or
    // one whose certificate changed, must never be answered from a cache.
    const requests: SwRequest[] = [
      { mode: 'navigate', credentials: 'include' },
      { mode: 'cors', credentials: 'same-origin' },
      { mode: 'no-cors', credentials: 'omit' },
    ];

    for (const path of paths) {
      expect(sw.isNeverCachedPath(path), `${path} must be on the never-cache list`).toBe(true);
      for (const request of requests) {
        expect(
          sw.routeFor(request, `https://ismp.example.test${path}`),
          `${request.mode} ${path} must not be cached`
        ).toBe('bypass');
      }
    }
  });
});
