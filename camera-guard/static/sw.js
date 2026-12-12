// Service worker: يجعل الصفحة قابلة للتثبيت ويعرض إشعارات الإنذار
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', () => {});     // مطلوب لقابلية التثبيت؛ كل شيء يمرّ للشبكة
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch (_) { d = {title: 'إنذار', body: e.data ? e.data.text() : ''}; }
  e.waitUntil(self.registration.showNotification(d.title || 'إنذار', {
    body: d.body, icon: '/static/icon-192.png', badge: '/static/icon-192.png', tag: d.tag,
    data: {url: d.url || '/'}, requireInteraction: true, vibrate: [300, 100, 300, 100, 600], dir: 'rtl', lang: 'ar'}));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(clients.matchAll({type: 'window'}).then(l => {
    for (const c of l) if ('focus' in c) { c.navigate(url); return c.focus(); }
    return clients.openWindow(url);
  }));
});
