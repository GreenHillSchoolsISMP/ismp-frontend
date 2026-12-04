/* GreenHill ISMP service worker.
 * Hand-written, no build step, no dependencies.
 *
 * Rules:
 *  - Never cache authenticated traffic: /api/*, /callback, /signin, /o/*, the
 *    public certificate pages under /verify/* and anything carrying credentials
 *    always go straight to the network.
 *  - Page navigations are network-first and are never written to a cache, so a
 *    signed-out browser keeps nothing from a staff session. When the network is
 *    unavailable we serve a tiny inline "offline" page instead.
 *  - Only /assets/* (hashed, immutable build output) is cache-first.
 */

var CACHE_VERSION = 'v1';
var CACHE_NAME = 'ismp-static-' + CACHE_VERSION;

var OFFLINE_HTML =
  '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<title>Offline - GreenHill ISMP</title>' +
  '<style>' +
  'html,body{margin:0;height:100%}' +
  'body{display:flex;align-items:center;justify-content:center;' +
  'font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;' +
  'background:#f8f9fa;color:#1a2b4c;text-align:center;padding:24px}' +
  'p{margin:0;max-width:22rem}' +
  'strong{display:block;font-size:1.05rem;margin-bottom:.35rem}' +
  'span{color:#6b7280}' +
  '</style></head><body><p><strong>You&rsquo;re offline.</strong>' +
  '<span>Check your connection and try again.</span></p></body></html>';

/* Paths that must never be read from, or written to, a cache.
 * /verify is a certificate behind a public link: it must always come from the
 * network so a link switched off, or an altered certificate, is never served
 * from a stale copy. /api covers the public certificate API below it. */
var NEVER_CACHE_PATHS = ['/api', '/callback', '/signin', '/verify', '/o'];

/* Decisions returned by routeFor(). */
var BYPASS = 'bypass';
var NAVIGATION = 'navigation';
var ASSET = 'asset';

function isNeverCachedPath(pathname) {
  for (var i = 0; i < NEVER_CACHE_PATHS.length; i += 1) {
    var base = NEVER_CACHE_PATHS[i];
    if (pathname === base || pathname.indexOf(base + '/') === 0) return true;
  }
  return false;
}

function hasCredentialHeaders(request) {
  var headers = request && request.headers;
  if (!headers || typeof headers.get !== 'function') return false;
  return Boolean(headers.get('authorization') || headers.get('cookie'));
}

/**
 * Pure routing decision for a request. Returns 'bypass' (network only, never
 * cached), 'navigation' (network-first with an offline fallback, never cached)
 * or 'asset' (cache-first).
 */
function routeFor(request, href) {
  var url = new URL(href || request.url, self.location.href);
  var pathname = url.pathname;

  if (isNeverCachedPath(pathname)) return BYPASS;
  if (hasCredentialHeaders(request)) return BYPASS;

  var credentials = request.credentials || 'same-origin';
  if (credentials === 'include' && url.origin !== self.location.origin) return BYPASS;

  if (request.mode === 'navigate') return NAVIGATION;
  if (request.destination === 'document') return NAVIGATION;

  if (url.origin !== self.location.origin) return BYPASS;
  if (pathname.indexOf('/assets/') === 0) return ASSET;

  return BYPASS;
}

/* Exposed for tests; the worker itself does not need it. */
self.ISMP_SW = {
  CACHE_NAME: CACHE_NAME,
  routeFor: routeFor,
  isNeverCachedPath: isNeverCachedPath,
};

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (names) {
        return Promise.all(
          names.map(function (name) {
            if (name === CACHE_NAME) return Promise.resolve(false);
            return caches.delete(name);
          }),
        );
      })
      .then(function () {
        return self.clients.claim();
      }),
  );
});

function offlineResponse() {
  return new Response(OFFLINE_HTML, {
    status: 503,
    statusText: 'Offline',
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function cacheFirst(request) {
  return caches.open(CACHE_NAME).then(function (cache) {
    return cache.match(request).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        if (response && response.ok) cache.put(request, response.clone());
        return response;
      });
    });
  });
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var route = routeFor(request);
  if (route === BYPASS) return;

  if (route === ASSET) {
    event.respondWith(cacheFirst(request));
    return;
  }

  event.respondWith(
    fetch(request).catch(function () {
      return offlineResponse();
    }),
  );
});
