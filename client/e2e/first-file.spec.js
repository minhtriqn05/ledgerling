import { expect, test } from '@playwright/test';

// The first file of the app does not always arrive: a train, a lift, a bad Wi-Fi
const FIRST_FILE = /\/assets\/index-[\w-]+\.js$/;
const heading = (page) => page.getByRole('heading', { level: 1 });

test('a first file that got lost on the way is asked for again', async ({ page }) => {
  let asked = 0;
  await page.route(FIRST_FILE, (route) => (++asked === 1 ? route.abort() : route.continue()));
  await page.goto('/login');
  await expect(heading(page)).toBeVisible();
  expect(asked).toBeGreaterThan(1);
});

test('when it does not arrive at all, the page says so in the language of the app', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ledgerling.language', 'vi'));
  await page.route(FIRST_FILE, (route) => route.abort());
  await page.goto('/login');
  const message = page.getByRole('alert');
  await expect(message).toContainText('Kiểm tra kết nối mạng');

  await page.unroute(FIRST_FILE);
  await message.getByRole('button', { name: 'Tải lại' }).click();
  await expect(heading(page)).toBeVisible();
});
