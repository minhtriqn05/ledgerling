/* global self, clients, MessageChannel */
// The part of the service worker that shows the messages of the server while the app is closed (Web Push). Workbox writes the rest
// of the worker and loads this file into it (vite.config.js). The words come ready from the server, in the language of this device.

const NO_ANSWER_MS = 1000;

self.addEventListener('push', (event) => {
  const { title = 'Ledgerling', body = '', link = '/', tag } = event.data?.json() ?? {};
  event.waitUntil(
    self.registration.showNotification(title, { body, tag, icon: '/pwa-192x192.png', badge: '/badge-96x96.png', data: { link } })
  );
});

// Only a page of this app is ever opened, whatever the message says
function addressOf(link) {
  const home = new URL('/', self.location.origin);
  if (!URL.canParse(link, home)) return home.href;
  const address = new URL(link, home);
  return address.origin === home.origin ? address.href : home.href;
}

// An open app goes to the page by itself and keeps what it has loaded (components/AppLayout/usePushDevice.ts)
function tellOpenApp(app, address) {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => resolve(true);
    setTimeout(resolve, NO_ANSWER_MS, false);
    app.postMessage({ type: 'open-page', address }, [port2]);
  });
}

async function open(address) {
  const [app] = await clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (!app) return clients.openWindow(address);
  await app.focus().catch(() => {}); // a browser may refuse; the page is opened all the same
  return (await tellOpenApp(app, address)) || app.navigate(address);
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(open(addressOf(event.notification.data?.link ?? '/')));
});
