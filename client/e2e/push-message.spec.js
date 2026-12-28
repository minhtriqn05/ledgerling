import { expect, test } from '@playwright/test';
import { register } from './helpers/account.js';

// A message of the server while the app is closed. The push service of the browser is played by its developer tools; no message leaves
// this computer. The small Chromium the other tests run in has no notifications, so this file asks for the whole one.
test.use({ channel: 'chromium', serviceWorkers: 'allow', permissions: ['notifications'] });

test('a message on the device is shown with its words, and a press on it goes to its page in the open app, only to pages of this app', async ({ page, context, baseURL }, testInfo) => {
  test.setTimeout(75000);
  await register(page, testInfo, 'push');
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 20000 });
  const worker = context.serviceWorkers()[0];

  const tools = await context.newCDPSession(page);
  const registered = new Promise((resolve) => {
    tools.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => registrations.length > 0 && resolve(registrations.at(-1).registrationId));
  });
  await tools.send('ServiceWorker.enable');
  const registrationId = await registered;
  const deliver = (message) => tools.send('ServiceWorker.deliverPushMessage', { origin: new URL(baseURL).origin, registrationId, data: JSON.stringify(message) });
  const shown = () => worker.evaluate(async () => (await globalThis.registration.getNotifications()).map(({ title, body, tag }) => ({ title, body, tag })));

  // On a busy computer Chrome sometimes loses a message it was given this way, and it is given again. One with the same tag takes the
  // place of the first, so there is never a second one.
  const arrives = ({ link, ...words }) =>
    expect(async () => {
      await deliver({ link, ...words });
      await expect.poll(shown, { intervals: [500], timeout: 4000 }).toEqual([words]);
    }).toPass({ timeout: 25000 });

  await arrives({ title: 'Rent is due tomorrow', body: 'There is enough in Bank.', link: '/recurring', tag: 'one' });

  // Nobody but the system can press a real one, so the worker hears of the press from here
  const press = () =>
    worker.evaluate(async () => {
      const [notification] = await globalThis.registration.getNotifications();
      const event = new Event('notificationclick');
      let work;
      Object.assign(event, { notification, waitUntil: (promise) => (work = promise) });
      globalThis.dispatchEvent(event);
      await work;
    });
  // Something the page would lose if it were loaded anew
  await page.evaluate(() => (window.stillHere = true));
  await press();
  await expect(page).toHaveURL(/\/recurring$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => window.stillHere)).toBe(true);
  await expect.poll(shown).toEqual([]);

  await arrives({ title: 'Look here', body: '', link: 'https://example.com/recurring', tag: 'two' });
  await press();
  await expect(page).toHaveURL(`${new URL(baseURL).origin}/`);
});
