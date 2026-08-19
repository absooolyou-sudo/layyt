// يا لييت - Service Worker للإشعارات الدفعية و PWA
const CACHE_NAME = 'yaleat-pwa-v4';
const APP_SHELL = [
  './',
  './index.html',
  './chat.html',
  './css/style.css',
  './js/chat.js',
  './js/emojis-data.js',
  './manifest.json',
  './background-hearts-at.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png'
];

const DEFAULT_ICON = './icons/icon-192.png';
const DEFAULT_BADGE = './icons/icon-192.png';
const MESSAGE_VIBRATION = [220, 120, 220, 120, 220];
const NUDGE_VIBRATION = [300, 140, 300, 140, 700];

function buildNotificationOptions(payload = {}) {
  const data = payload.data || {};
  const body = payload.body || data.body || 'لديك رسالة جديدة';
  const isNudge = payload.kind === 'nudge' || data.kind === 'nudge';
  
  return {
    body,
    icon: payload.icon || data.icon || DEFAULT_ICON,
    badge: payload.badge || data.badge || DEFAULT_BADGE,
    tag: payload.tag || data.tag || (isNudge ? 'yaleat-nudge' : 'yaleat-message'),
    renotify: true,
    requireInteraction: Boolean(payload.requireInteraction ?? data.requireInteraction ?? isNudge),
    silent: false,
    vibrate: payload.vibrate || data.vibrate || (isNudge ? NUDGE_VIBRATION : MESSAGE_VIBRATION),
    data: {
      url: data.url || payload.url || './chat.html',
      kind: data.kind || payload.kind || 'message',
      ...data
    }
  };
}

// ===== التثبيت والتفعيل =====
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .catch(() => Promise.resolve())
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches.keys().then((keys) => 
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
    ])
  );
});

// ===== جلب الملفات (Cache First) =====
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  
  // لا نخزن طلبات API
  if (event.request.url.includes('/api/')) return;
  
  event.respondWith((async () => {
    try {
      const response = await fetch(event.request);
      if (response && response.status === 200 && event.request.url.startsWith(self.location.origin)) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(event.request, response.clone());
      }
      return response;
    } catch (error) {
      const cached = await caches.match(event.request, { ignoreSearch: true });
      return cached || new Response('Offline', { 
        status: 503, 
        headers: { 'Content-Type': 'text/plain; charset=utf-8' } 
      });
    }
  })());
});

// ===== استقبال الرسائل من التطبيق =====
self.addEventListener('message', (event) => {
  if (!event.data) return;
  
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  
  if (event.data.type === 'SHOW_NOTIFICATION') {
    const title = event.data.title || 'يا لييت 💬';
    const options = buildNotificationOptions({
      body: event.data.body,
      kind: event.data.kind,
      tag: event.data.tag,
      requireInteraction: event.data.requireInteraction,
      vibrate: event.data.vibrate,
      url: event.data.url
    });
    event.waitUntil(self.registration.showNotification(title, options));
  }
});

// ===== استقبال الإشعارات الدفعية (Push API) =====
self.addEventListener('push', (event) => {
  let data = {};
  
  try {
    data = event.data ? event.data.json() : {};
  } catch (error) {
    data = { body: event.data ? event.data.text() : 'لديك رسالة جديدة' };
  }
  
  const title = data.title || 'يا لييت 💬';
  const options = buildNotificationOptions({
    body: data.body,
    kind: data.type || data.kind,
    tag: data.tag,
    requireInteraction: data.requireInteraction,
    vibrate: data.vibrate,
    url: './chat.html',
    data: data.data || {}
  });
  
  // تشغيل صوت النكزة إذا كانت نكزة
  if (data.type === 'nudge' || data.kind === 'nudge') {
    try {
      self.registration.showNotification(title, options);
    } catch (e) {}
  }
  
  event.waitUntil(self.registration.showNotification(title, options));
});

// ===== النقر على الإشعار =====
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  
  const targetUrl = event.notification?.data?.url || './chat.html';
  
  event.waitUntil((async () => {
    const clientList = await clients.matchAll({ 
      type: 'window', 
      includeUncontrolled: true 
    });
    
    for (const client of clientList) {
      if ('focus' in client) {
        await client.focus();
        if ('navigate' in client && targetUrl) {
          try { await client.navigate(targetUrl); } catch (_) {}
        }
        return;
      }
    }
    
    if (clients.openWindow) {
      return clients.openWindow(targetUrl);
    }
  })());
});

// ===== إغلاق الإشعار =====
self.addEventListener('notificationclose', () => {
  // يمكن إضافة تحليل هنا
});

// ===== الخلفية Sync =====
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-messages') {
    event.waitUntil(Promise.resolve());
  }
});
