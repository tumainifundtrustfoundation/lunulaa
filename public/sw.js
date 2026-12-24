/**
 * Lupanulla Elimu Hub - Service Worker Configuration
 * --------------------------------------------------
 * Caches built static assets, Google fonts, CDN scripts, and offline API responses
 * while strictly bypassing live Firebase/Google endpoints, config files, and Vite dev modules.
 */

const CACHE_NAME = 'lupanulla-academic-cache-v6';
const PRECACHE_ASSETS = [
  '/logo.jpg',
  '/images/lupanulla-brand-logo.jpg',
  '/favicon.png',
  '/favicon-32.png',
  '/favicon.ico',
  '/apple-touch-icon.png',
  '/assets/aistudio/image_b7ebf228.png'
];

// External assets to precache or cache dynamically
const GOOGLE_FONTS_ORIGIN = 'https://fonts.gstatic.com';
const GOOGLE_FONTS_STYLING = 'https://fonts.googleapis.com';
const CDN_JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
const CDN_PHOSPHOR = 'https://unpkg.com/@phosphor-icons/web';

function shouldBypassCache(request, url) {
  if (request.method !== 'GET') return true;

  // Never intercept Firebase or Google API endpoints (except Google Fonts CSS/fonts)
  if (
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('identitytoolkit.googleapis.com') ||
    url.hostname.includes('securetoken.googleapis.com') ||
    url.hostname.includes('firebaseinstallations.googleapis.com') ||
    url.hostname.includes('firebaseio.com') ||
    (url.hostname.includes('googleapis.com') && url.origin !== GOOGLE_FONTS_STYLING)
  ) {
    return true;
  }

  // Never cache dynamic Firebase config, Vite dev modules, or HMR requests
  if (url.origin === self.location.origin) {
    const p = url.pathname;
    if (
      p === '/sitemap.xml' ||
      p === '/robots.txt' ||
      p === '/api/sitemap' ||
      p === '/api/sitemap/refresh' ||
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
      /\.(png|jpg|jpeg|webp|svg|ico|woff2?|ttf|eot|css|webmanifest)$/.test(p)
    );
  }

  return false;
}

// Install event - Precaches core static assets and activates immediately
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS).catch((err) => {
        console.warn('[Service Worker] Error during precaching assets:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

// Activate event - Clears all stale caches (including v1/v2) and takes control immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch event - Network-First for navigation & API, Stale-While-Revalidate for built static assets only
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // 1. Bypass non-GET, Firebase/Google APIs, config JSON, and Vite dev modules
  if (shouldBypassCache(request, url)) {
    return;
  }

  // 2. Navigation requests (HTML Pages / Routes) -> Network-First, fallback to cached index.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return response;
        })
        .catch(() => {
          return caches.match(request).then((cachedResponse) => {
            if (cachedResponse) return cachedResponse;
            return caches.match('/index.html');
          });
        })
    );
    return;
  }

  // 3. API Endpoints -> Network-First with offline cache fallback (checked BEFORE static assets)
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          return caches.match(request).then((cachedResponse) => {
            if (cachedResponse) return cachedResponse;
            return new Response(
              JSON.stringify({
                error: 'Uko nje ya mtandao (Offline)',
                message: 'Mada na rasilimali ulizozipakua hapo awali bado zinaweza kufikiwa offline.',
                offline: true
              }),
              { headers: { 'Content-Type': 'application/json' } }
            );
          });
        })
    );
    return;
  }

  // 4. Built Static Assets & Fonts/CDN -> Stale-While-Revalidate
  if (isCacheableStaticAsset(request, url)) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const fetchPromise = fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        }).catch((err) => {
          console.warn('[Service Worker] Failed to fetch background asset update:', err);
          return cachedResponse;
        });

        return cachedResponse || fetchPromise;
      })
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

// 5. Handle messages from client for proactive caching and syncing of favorite subjects/topics
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SYNC_FAVORITES') {
    const favorites = event.data.favorites || [];

    const syncPromises = favorites.map((topicTitle) => {
      const targetUrl = `/api/study-materials?topic=${encodeURIComponent(topicTitle)}`;

      return fetch(targetUrl)
        .then((response) => {
          if (response.status === 200) {
            const responseClone = response.clone();
            return caches.open(CACHE_NAME).then((cache) => {
              return cache.put(targetUrl, responseClone);
            });
          }
        })
        .catch((err) => {
          console.warn('[Service Worker] Failed proactive caching for topic:', topicTitle, err);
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
