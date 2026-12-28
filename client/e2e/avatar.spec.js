import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PASSWORD, openDemo, register } from './helpers/account.js';
import { isPhone, openMore } from './helpers/device.js';
import { API_URL } from './helpers/servers.js';

// Avatars: a ready-made one or an uploaded photo, shown in the menu at once and kept after a reload.
// The API (playwright.config.js, in-memory database) seeds the demo account and one admin when it starts.

// The sheet with the pictures. Everybody finds it in Settings; it opens from the picture in the menu too.
async function openPictures(page) {
  await page.goto('/settings/profile');
  await page.getByRole('main').getByRole('button', { name: 'Change the picture' }).click();
  return pictures(page);
}
const pictures = (page) => page.getByRole('dialog', { name: 'Your picture' });

// Shows the pictures of one group
async function openGroup(dialog, group) {
  await dialog.getByRole('group', { name: 'Avatar groups' }).getByRole('button', { name: group, exact: true }).click();
  return dialog.getByRole('group', { name: group, exact: true }).getByRole('button');
}

// The picture of this person in the menu: behind "More" on a phone
async function menuAvatar(page) {
  const more = isPhone(test.info()) ? await openMore(page) : page.getByTestId('menu');
  return more.locator('[data-avatar]');
}

const meAvatar = async (page) => {
  const token = await page.evaluate(() => localStorage.getItem('token'));
  const response = await page.request.get(`${API_URL}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
  return (await response.json()).data.avatar;
};

test('a new account gets one of the ready-made avatars', async ({ page }, testInfo) => {
  await register(page, testInfo, 'random');

  const avatar = await menuAvatar(page);
  await expect(avatar).toHaveAttribute('data-avatar', 'preset');
  await expect(avatar.locator('img')).toBeVisible();
  expect((await meAvatar(page)).type).toBe('preset');
});

test('picking a ready-made avatar shows it in the menu once it is used, and keeps it after a reload', async ({ page }, testInfo) => {
  await register(page, testInfo, 'preset');
  const dialog = await openPictures(page);
  const before = await meAvatar(page);

  // Four groups of pictures
  for (const [group, count] of [['Landscapes', 14], ['Things', 32], ['Fun pictures', 32], ['Letters', 8]]) {
    await expect(await openGroup(dialog, group)).toHaveCount(count);
  }

  await openGroup(dialog, 'Fun pictures');
  const fox = dialog.getByRole('button', { name: 'Fox' });
  await fox.click();
  await expect(fox).toHaveAttribute('aria-pressed', 'true');
  expect(await meAvatar(page), 'nothing is saved before "Use this picture"').toEqual(before);
  const chosen = await fox.locator('img').getAttribute('src');
  await dialog.getByRole('button', { name: 'Use this picture' }).click();
  await expect(page.getByText('Avatar updated')).toBeVisible();
  await expect(dialog).toBeHidden();

  const inMenu = await menuAvatar(page);
  await expect(inMenu).toHaveAttribute('data-avatar', 'preset');
  await expect(inMenu.locator('img')).toHaveAttribute('src', chosen);
  expect(await meAvatar(page)).toEqual({ type: 'preset', value: 'fox' });

  // F5: the choice is kept (it comes from the API, not from the page), and the sheet opens at its group
  await page.reload();
  await expect((await menuAvatar(page)).locator('img')).toHaveAttribute('src', chosen);
  await openPictures(page);
  await expect(fox).toHaveAttribute('aria-pressed', 'true');
});

test('an uploaded photo is cropped, shown in the menu at once and kept after a reload', { tag: '@smoke' }, async ({ page }, testInfo) => {
  await register(page, testInfo, 'upload');
  const dialog = await openPictures(page);

  const photo = await readFile('public/pwa-512x512.png');
  await page.getByTestId('avatar-file').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: photo });

  // The box with the photo in it, a zoom slider, and nothing is saved yet
  await expect(dialog.getByTestId('avatar-crop-area').locator('img')).toBeVisible();
  expect((await meAvatar(page)).type).toBe('preset');

  // Zoom in, then move the photo with the arrow keys
  await dialog.getByLabel('Zoom').fill('2');
  const area = dialog.getByTestId('avatar-crop-area');
  await area.focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowDown');

  await dialog.getByRole('button', { name: 'Use this picture' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Avatar updated')).toBeVisible();

  const inMenu = await menuAvatar(page);
  await expect(inMenu).toHaveAttribute('data-avatar', 'upload');
  const saved = await meAvatar(page);
  expect(saved.type).toBe('upload');
  // A small WebP: 256 x 256, about 100 kB at most
  expect(saved.value).toMatch(/^data:image\/webp;base64,/);
  expect(Buffer.from(saved.value.split(',')[1], 'base64').length).toBeLessThanOrEqual(100 * 1024);
  const size = await page.evaluate(
    (src) =>
      new Promise((resolve) => {
        const image = new Image();
        image.onload = () => resolve([image.naturalWidth, image.naturalHeight]);
        image.src = src;
      }),
    saved.value
  );
  expect(size).toEqual([256, 256]);

  await page.reload();
  await expect((await menuAvatar(page)).locator('img')).toHaveAttribute('src', saved.value);
});

test('closing the sheet with a photo in it saves nothing, and a file that is not an image is refused', async ({ page }, testInfo) => {
  await register(page, testInfo, 'cancel');
  let dialog = await openPictures(page);
  const before = await meAvatar(page);

  const photo = await readFile('public/pwa-192x192.png');
  await page.getByTestId('avatar-file').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: photo });
  await expect(dialog.getByTestId('avatar-crop-area').locator('img')).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
  expect(await meAvatar(page)).toEqual(before);

  dialog = await openPictures(page);
  await page.getByTestId('avatar-file').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(dialog.getByRole('alert')).toContainText('Choose a JPG, PNG or WebP image.');
  expect(await meAvatar(page)).toEqual(before);
});

test('without a picture there is the first letter of the name', async ({ page }, testInfo) => {
  await register(page, testInfo, 'remove', 'Zed Remover');
  const dialog = await openPictures(page);

  const remove = dialog.getByRole('button', { name: 'No picture, use the first letter of the name' });
  await remove.click();
  await expect(page.getByText('Avatar removed')).toBeVisible();
  await expect(dialog).toBeHidden();

  const inMenu = await menuAvatar(page);
  await expect(inMenu).toHaveAttribute('data-avatar', 'initial');
  await expect(inMenu).toHaveText('Z');
  expect(await meAvatar(page)).toBeUndefined();

  await page.reload();
  await expect((await menuAvatar(page))).toHaveText('Z');
});

test('the picture in the sheet of the menu opens the sheet to change it', async ({ page }, testInfo) => {
  await register(page, testInfo, 'more');

  const more = await openMore(page);
  await expect(more.locator('[data-avatar]')).toHaveAttribute('data-avatar', 'preset');
  await more.getByRole('button', { name: 'Change the picture' }).click();
  await expect(pictures(page)).toBeVisible();
});

test('the avatar keeps a visible edge on the dark theme', async ({ page }, testInfo) => {
  await register(page, testInfo, 'dark');
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));

  // The ring belongs to the button it stands in
  const button = page.getByRole('button', { name: 'Other pages and settings' });
  await expect(button.locator('[data-avatar]')).toBeVisible();
  const ring = await button.evaluate((element) => getComputedStyle(element).boxShadow);
  expect(ring).not.toBe('none');
});

test('the demo account has its fixed avatar and cannot change it', async ({ page }) => {
  await openDemo(page);

  const avatar = await menuAvatar(page);
  await expect(avatar).toHaveAttribute('data-avatar', 'preset');
  expect(await meAvatar(page)).toEqual({ type: 'preset', value: 'panda' });

  // Nothing to change it with, not in Settings and not in the menu
  await page.goto('/settings/profile');
  await expect(page.getByLabel('Name shown')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Change the picture' })).toHaveCount(0);
  await openMore(page);
  await expect(page.getByRole('button', { name: 'Change the picture' })).toHaveCount(0);

  // The API refuses too
  const token = await page.evaluate(() => localStorage.getItem('token'));
  const response = await page.request.patch(`${API_URL}/users/me/avatar`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { type: 'preset', value: 'tiger' },
  });
  expect(response.status()).toBe(403);
  expect((await response.json()).code).toBe('DEMO_READ_ONLY');
});

test('the Admin list shows the avatar of every user', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('admin@e2e.test');
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();

  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Admin', level: 1 })).toBeVisible();
  const rows = page.getByRole('region', { name: 'Accounts', exact: true }).getByRole('listitem');
  await expect(rows.first()).toBeVisible();
  const count = await rows.count();
  for (let i = 0; i < count; i += 1) {
    await expect(rows.nth(i).locator('[data-avatar]')).toBeVisible();
  }
  // The demo account has the avatar the seed gave it
  await page.getByLabel('Search by name or email').fill('demo@example.com');
  await expect(rows).toHaveCount(1);
  await expect(rows.first().locator('[data-avatar="preset"]')).toBeVisible();
});
