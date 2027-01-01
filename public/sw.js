/**
 * Lupanulla Elimu Hub - Service Worker Configuration (v9 - Online Only)
 * ----------------------------------------------------------------------
 * - Strictly requires an active internet connection to load any page or API.
 * - Precaches ONLY /offline.html so users see a clean branded notice instead
 *   of cached pages or the browser's default dinosaur screen.
 * - Never caches HTML pages, app shell (/ or /index.html), API responses,
 *   or Firebase/Auth endpoints.
 * - Preserves device push notification and notification click handlers.
 */

const CACHE_VERSION = 'v9-online-only';
const OFFLINE_CACHE = `lupanulla-offline-${CACHE_VERSION}`;
const ACTIVE_CACHES = [OFFLINE_CACHE];
const OFFLINE_FALLBACK_URL = '/offline.html';
const NAVIGATION_TIMEOUT_MS = 8000;

function shouldBypass(request, url) {
  if (request.method !== 'GET') return true;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;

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
    url.hostname.includes('googleapis.com')
  ) {
    return true;
  }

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

function fetchWithTimeout(requestOrPromise, timeoutMs) {
  if (typeof AbortController === 'undefined') {
    return requestOrPromise instanceof Request ? fetch(requestOrPromise) : requestOrPromise;
  }

  const controller = new AbortController();
  let timeoutId;

  const networkPromise =
    requestOrPromise instanceof Request
      ? fetch(requestOrPromise, { signal: controller.signal, cache: 'no-store' })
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

async function getOfflineNotice() {
  const offlinePage = await caches.match(OFFLINE_FALLBACK_URL);
  if (offlinePage) return offlinePage;

  return new Response(
    '<!doctype html><html lang="sw"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Hakuna Mtandao | Lupanulla Elimu Hub</title></head><body style="font-family:sans-serif;text-align:center;padding:40px;background:#fef9d9;color:#0f3d75"><h1>Hakuna Mtandao</h1><p>Tovuti hii inahitaji intaneti kufungua ukurasa wowote. Tafadhali washa Data au Wi-Fi kisha jaribu tena.</p><button onclick="location.reload()" style="padding:12px 20px;border:none;border-radius:10px;background:#0f3d75;color:#fff;font-weight:700;cursor:pointer">Jaribu Tena</button></body></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

// Install: cache ONLY /offline.html
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) =>
        fetch(OFFLINE_FALLBACK_URL, { cache: 'no-cache' })
          .then((res) => (res && res.ok ? cache.put(OFFLINE_FALLBACK_URL, res) : undefined))
          .catch(() => undefined)
      )
      .then(() => self.skipWaiting())
  );
});

// Activate: purge ALL previous page/static/runtime caches immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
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

// Fetch: strictly online-only for pages and APIs (no offline cached content)
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (shouldBypass(request, url)) {
    return;
  }

  // Navigation requests: MUST succeed from network; otherwise return /offline.html
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          return await fetchWithTimeout(request, NAVIGATION_TIMEOUT_MS);
        } catch {
          return getOfflineNotice();
        }
      })()
    );
    return;
  }

  // API endpoints: MUST succeed from network; otherwise return 503 JSON
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request, { cache: 'no-store' }).catch(
        () =>
          new Response(
            JSON.stringify({
              error: 'Hakuna mtandao (Offline)',
              message: 'Tafadhali unganisha intaneti ili kuendelea.',
              offline: true,
            }),
            { status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
          )
      )
    );
  }
});

// Push Notifications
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

// Notification click handler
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
