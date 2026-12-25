/**
 * Lupanulla Elimu Hub - Service Worker Configuration (v7)
 * -------------------------------------------------------
 * - Fast offline fallback: precaches /offline.html and the app shell (/)
 *   so users never see the browser's default dinosaur "Offline mode" screen.
 * - Speed optimizations: navigation preload, fast network timeouts,
 *   Cache-First for immutable hashed bundles & fonts, and Stale-While-Revalidate
 *   for other static assets with cache-size caps.
 * - Strictly bypasses live Firebase, App Check, reCAPTCHA, auth proxy (/__/auth/),
 *   analytics/ads, config files, and Vite dev modules.
 */

const CACHE_VERSION = 'v7';
const SHELL_CACHE = `lupanulla-shell-${CACHE_VERSION}`;
const STATIC_CACHE = `lupanulla-static-${CACHE_VERSION}`;
const RUNTIME_CACHE = `lupanulla-runtime-${CACHE_VERSION}`;
const ACTIVE_CACHES = [SHELL_CACHE, STATIC_CACHE, RUNTIME_CACHE];

const OFFLINE_FALLBACK_URL = '/offline.html';
const MAX_STATIC_ENTRIES = 120;
const MAX_RUNTIME_ENTRIES = 60;
const NAVIGATION_TIMEOUT_MS = 3500;
const API_TIMEOUT_MS = 4500;

// Keep precache lean for fast first-time install on slow mobile networks
const PRECACHE_URLS = [
  OFFLINE_FALLBACK_URL,
  '/',
  '/manifest.webmanifest',
  '/favicon.png',
  '/favicon-32.png',
  '/favicon.ico',
  '/apple-touch-icon.png',
  '/assets/aistudio/image_b7ebf228.png'
];

const GOOGLE_FONTS_ORIGIN = 'https://fonts.gstatic.com';
const GOOGLE_FONTS_STYLING = 'https://fonts.googleapis.com';
const CDN_JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
const CDN_PHOSPHOR = 'https://unpkg.com/@phosphor-icons/web';

function shouldBypassCache(request, url) {
  if (request.method !== 'GET') return true;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;

  // Never intercept Firebase, App Check, reCAPTCHA, analytics, or ad endpoints
  if (
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('identitytoolkit.googleapis.com') ||
    url.hostname.includes('securetoken.googleapis.com') ||
    url.hostname.includes('firebaseinstallations.googleapis.com') ||
    url.hostname.includes('firebaseappcheck.googleapis.com') ||
    url.hostname.includes('firebaseio.com') ||
    url.hostname.includes('firebasestorage.app') ||
    url.hostname.includes('googletagmanager.com') ||
    url.hostname.includes('google-analytics.com') ||
    url.hostname.includes('googlesyndication.com') ||
    url.hostname.includes('doubleclick.net') ||
    (url.hostname === 'www.google.com' && url.pathname.startsWith('/recaptcha')) ||
    (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/recaptcha')) ||
    (url.hostname.includes('googleapis.com') && url.origin !== GOOGLE_FONTS_STYLING)
  ) {
    return true;
  }

  // Never intercept auth proxy, dynamic config, sitemaps, or Vite dev modules
  if (url.origin === self.location.origin) {
    const p = url.pathname;
    if (
      p === '/sitemap.xml' ||
      p === '/robots.txt' ||
      p === '/api/sitemap' ||
      p === '/api/sitemap/refresh' ||
      p.startsWith('/__/auth/') ||
      p.includes('firebase-applet-config.json') ||
      p.startsWith('/src/') ||
      p.startsWith('/@vite') ||
      p.startsWith('/@react-refresh') ||
      p.startsWith('/@fs/') ||
      p.startsWith('/@id/') ||
      p.startsWith('/node_modules/') ||
      p.includes('/ws') ||
      url.search.includes('hmr') ||
      /\.(ts|tsx|jsx)$/.test(p)
    ) {
      return true;
    }
  }

  return false;
}

// Immutable content-hashed Vite bundles and Google font binaries never change
function isImmutableAsset(url) {
  if (url.origin === GOOGLE_FONTS_ORIGIN) {
    return true;
  }
  if (url.origin === self.location.origin) {
    const p = url.pathname;
    // Vite outputs hashed files like /assets/index-CVJAiox1.js or .css
    if (/^\/assets\/.+-[a-zA-Z0-9_-]{6,}\.(js|css|woff2?|png|jpg|jpeg|webp|svg)$/.test(p)) {
      return true;
    }
    return /\.(woff2?)$/.test(p);
  }
  return false;
}

function isCacheableStaticAsset(request, url) {
  if (
    url.origin === GOOGLE_FONTS_ORIGIN ||
    url.origin === GOOGLE_FONTS_STYLING ||
    request.url.startsWith(CDN_JSPDF) ||
    request.url.startsWith(CDN_PHOSPHOR)
  ) {
    return true;
  }

  if (url.origin === self.location.origin) {
    const p = url.pathname;
    return (
      p.startsWith('/assets/') ||
      /\.(png|jpg|jpeg|webp|svg|ico|woff2?|ttf|eot|css|js|webmanifest)$/.test(p)
    );
  }

  return false;
}

function fetchWithTimeout(requestOrPromise, timeoutMs) {
  if (typeof AbortController === 'undefined') {
    return requestOrPromise instanceof Request ? fetch(requestOrPromise) : requestOrPromise;
  }

  const controller = new AbortController();
  let timeoutId;

  const networkPromise =
    requestOrPromise instanceof Request
      ? fetch(requestOrPromise, { signal: controller.signal })
      : requestOrPromise;

  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      controller.abort();
      reject(new Error('NETWORK_TIMEOUT'));
    }, timeoutMs);
  });

  return Promise.race([networkPromise, timeoutPromise]).finally(() => {
    if (timeoutId) clearTimeout(timeoutId);
  });
}

async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxEntries) {
      const toDelete = keys.length - maxEntries;
      await Promise.all(keys.slice(0, toDelete).map((key) => cache.delete(key)));
    }
  } catch {
    // Ignore storage quota cleanup errors
  }
}

async function precacheResilient() {
  const cache = await caches.open(SHELL_CACHE);
  await Promise.allSettled(
    PRECACHE_URLS.map(async (url) => {
      try {
        const response = await fetch(url, { cache: 'no-cache' });
        if (response && response.ok) {
          await cache.put(url, response);
          // Also store '/' under '/index.html' so both lookups succeed offline
          if (url === '/') {
            await cache.put('/index.html', response.clone());
          }
        }
      } catch {
        // One missing asset must never fail the whole SW install
      }
    })
  );
}

// Install: precache offline fallback + app shell, then activate promptly
self.addEventListener('install', (event) => {
  event.waitUntil(
    precacheResilient().then(() => self.skipWaiting())
  );
});

// Activate: enable navigation preload, purge old caches, claim clients
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      if (self.registration.navigationPreload) {
        try {
          await self.registration.navigationPreload.enable();
        } catch {
          // Navigation preload is optional
        }
      }

      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames.map((name) => {
          if (!ACTIVE_CACHES.includes(name)) {
            return caches.delete(name);
          }
        })
      );

      await self.clients.claim();
    })()
  );
});

// Helper: resolve the best cached page or branded /offline.html
async function getOfflinePageFallback(request) {
  const exact = await caches.match(request);
  if (exact) return exact;

  const shell = (await caches.match('/')) || (await caches.match('/index.html'));
  if (shell) return shell;

  const offlinePage = await caches.match(OFFLINE_FALLBACK_URL);
  if (offlinePage) return offlinePage;

  return new Response(
    '<!doctype html><html lang="sw"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Uko Nje ya Mtandao</title></head><body style="font-family:sans-serif;text-align:center;padding:40px;background:#fef9d9;color:#0f3d75"><h1>Uko Nje ya Mtandao</h1><p>Tafadhali angalia intaneti yako kisha jaribu tena.</p><button onclick="location.reload()" style="padding:12px 20px;border:none;border-radius:10px;background:#0f3d75;color:#fff;font-weight:700">Jaribu Tena</button></body></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // 1. Bypass non-GET, Firebase/App Check/reCAPTCHA, auth proxy, config, and Vite dev modules
  if (shouldBypassCache(request, url)) {
    return;
  }

  // 2. Navigation requests: Navigation Preload + fast timeout -> cached page -> app shell -> /offline.html
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const preloadResponse = event.preloadResponse
            ? await fetchWithTimeout(event.preloadResponse, NAVIGATION_TIMEOUT_MS).catch(() => null)
            : null;
          const response =
            preloadResponse || (await fetchWithTimeout(request, NAVIGATION_TIMEOUT_MS));

          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(SHELL_CACHE).then((cache) => {
              cache.put(request, clone).catch(() => {});
              if (url.pathname === '/' || url.pathname === '/index.html') {
                cache.put('/', response.clone()).catch(() => {});
              }
            });
          }
          return response;
        } catch {
          return getOfflinePageFallback(request);
        }
      })()
    );
    return;
  }

  // 3. API endpoints: Network-First with timeout + offline cache fallback
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetchWithTimeout(request, API_TIMEOUT_MS);
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(RUNTIME_CACHE).then((cache) => {
              cache.put(request, clone).then(() => trimCache(RUNTIME_CACHE, MAX_RUNTIME_ENTRIES));
            });
          }
          return networkResponse;
        } catch {
          const cachedResponse = await caches.match(request);
          if (cachedResponse) return cachedResponse;

          return new Response(
            JSON.stringify({
              error: 'Uko nje ya mtandao (Offline)',
              message: 'Mada na rasilimali ulizozipakua hapo awali bado zinaweza kufikiwa offline.',
              offline: true
            }),
            { status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
          );
        }
      })()
    );
    return;
  }

  // 4. Immutable hashed Vite bundles & Google font files: Cache-First (instant repeat loads!)
  if (isImmutableAsset(url)) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);
        if (cached) return cached;

        try {
          const networkResponse = await fetch(request);
          if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
            const clone = networkResponse.clone();
            caches.open(STATIC_CACHE).then((cache) => {
              cache.put(request, clone).then(() => trimCache(STATIC_CACHE, MAX_STATIC_ENTRIES));
            });
          }
          return networkResponse;
        } catch {
          return new Response('', { status: 504, statusText: 'Offline' });
        }
      })()
    );
    return;
  }

  // 5. Other static assets (images, unhashed CSS/JS, font CSS, CDN scripts): Stale-While-Revalidate
  if (isCacheableStaticAsset(request, url)) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);
        const networkPromise = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
              const clone = networkResponse.clone();
              caches.open(STATIC_CACHE).then((cache) => {
                cache.put(request, clone).then(() => trimCache(STATIC_CACHE, MAX_STATIC_ENTRIES));
              });
            }
            return networkResponse;
          })
          .catch(() => cached || new Response('', { status: 504, statusText: 'Offline' }));

        return cached || networkPromise;
      })()
    );
  }
});

// 6. Push Notifications (supports future server-side Web Push / FCM payloads)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Lupanulla Elimu Hub',
    body: 'Kuna taarifa mpya kwenye Lupanulla Elimu Hub.',
    url: '/',
    tag: 'lupanulla-push',
  };
  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        title: parsed.title || parsed.notification?.title || payload.title,
        body: parsed.body || parsed.notification?.body || payload.body,
        url: parsed.url || parsed.data?.url || '/',
        tag: parsed.tag || payload.tag,
      };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/favicon.png',
      badge: '/favicon-32.png',
      tag: payload.tag,
      data: { url: payload.url },
    })
  );
});

// 7. Clicking a device notification focuses an open tab or opens the target page
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client && client.url.startsWith(self.location.origin)) {
          if (typeof client.navigate === 'function' && targetUrl !== '/') {
            client.navigate(targetUrl).catch(() => {});
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

// 8. Proactive caching and syncing of favorite subjects/topics from client
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SYNC_FAVORITES') {
    const favorites = event.data.favorites || [];

    const syncPromises = favorites.map((topicTitle) => {
      const targetUrl = `/api/study-materials?topic=${encodeURIComponent(topicTitle)}`;

      return fetch(targetUrl)
        .then((response) => {
          if (response.status === 200) {
            const responseClone = response.clone();
            return caches.open(RUNTIME_CACHE).then((cache) => {
              return cache.put(targetUrl, responseClone);
            });
          }
        })
        .catch(() => {
          // Ignore offline sync errors per item
        });
    });

    event.waitUntil(
      Promise.all(syncPromises).then(() => {
        return self.clients.matchAll().then((clients) => {
          clients.forEach((client) => {
            client.postMessage({
              type: 'SYNC_COMPLETE',
              favorites: favorites,
              timestamp: Date.now()
            });
          });
        });
      })
    );
  }
});
