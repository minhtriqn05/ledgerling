import { expect, test } from '@playwright/test';
import { register } from './helpers/account.js';
import { goTo, isPhone, openMore } from './helpers/device.js';
import { settingsLine, themeButton } from './helpers/settings.js';

// Settings on one page, the sheet of the menu, the language picker and the small helpers. Every test runs on a desktop and on a phone
// screen. The search, the tour and a session that ended have files of their own.
const bodyWidthFits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test.describe('Settings', () => {
  test('everything is on one page, and what cannot be undone waits behind its own dialog', async ({ page }, testInfo) => {
    await register(page, testInfo, 'one-page');
    await page.goto('/settings');
    for (const name of ['Appearance', 'Account', 'Phone notifications', 'Data', 'The app']) {
      await expect(page.getByRole('region', { name, exact: true })).toBeVisible();
    }
    await expect(page.getByRole('button', { name: 'Delete my account' })).toHaveCount(0);

    // It looks like what it is: in the color of what cannot be undone
    const button = settingsLine(page, 'Danger zone').getByRole('button', { name: 'Delete' });
    const color = await button.evaluate((element) => getComputedStyle(element).color);
    const danger = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.color = 'var(--color-danger-text)';
      document.body.appendChild(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    });
    expect(color).toBe(danger);

    await button.click();
    const dialog = page.getByRole('dialog', { name: 'Danger zone' });
    await expect(dialog.getByRole('button', { name: 'Delete my account' })).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('the Danger zone fields are never filled in by the browser', async ({ page }, testInfo) => {
    await register(page, testInfo, 'autofill');
    await page.goto('/settings/danger');
    await settingsLine(page, 'Danger zone').getByRole('button').click();

    const word = page.getByLabel('Type DELETE to confirm');
    const password = page.getByLabel('Your password');
    await expect(word).toHaveValue('');
    await expect(password).toHaveValue('');
    await expect(word).toHaveAttribute('autocomplete', 'off');
    await expect(word).toHaveAttribute('name', 'delete-confirmation');
    await expect(word).toHaveAttribute('type', 'text');
    await expect(password).toHaveAttribute('autocomplete', 'new-password');
    await expect(password).toHaveAttribute('name', 'delete-account-password');
    await expect(page.locator('form', { has: password })).toHaveAttribute('autocomplete', 'off');
    for (const attribute of ['data-1p-ignore', 'data-lpignore', 'data-bwignore']) {
      await expect(word).toHaveAttribute(attribute, 'true');
      await expect(password).toHaveAttribute(attribute, 'true');
    }
    // Nothing in the form looks like a login to a browser
    await expect(page.locator('form', { has: password }).locator('input[autocomplete="current-password"], input[autocomplete="username"], input[autocomplete="email"]')).toHaveCount(0);
  });

  test('leaving a form with unsaved changes asks first', async ({ page }, testInfo) => {
    await register(page, testInfo, 'unsaved');
    await page.goto('/settings/profile');
    const name = page.getByLabel('Name shown');
    await name.fill('A new name');

    await page.getByTestId('menu-logo').click();
    const question = page.getByRole('dialog', { name: 'Leave without saving?' });
    await expect(question).toBeVisible();

    // Stay: the same page, with what was typed
    await question.getByRole('button', { name: 'Stay' }).click();
    await expect(question).toBeHidden();
    await expect(page).toHaveURL(/\/settings\/profile$/);
    await expect(name).toHaveValue('A new name');

    // Saved: nothing to ask any more
    await page.getByRole('main').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Name updated')).toBeVisible();
    await page.getByTestId('menu-logo').click();
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();

    // Leave: goes on, and what was typed is gone
    await goTo(page, 'Settings');
    await name.fill('Half typed');
    await page.getByTestId('menu-logo').click();
    await expect(question).toBeVisible();
    await question.getByRole('button', { name: 'Leave' }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
    await goTo(page, 'Settings');
    await expect(name).toHaveValue('A new name');
  });
});

test.describe('the language picker', () => {
  test('opens the full list with a tick on the language in use', async ({ page }, testInfo) => {
    await register(page, testInfo, 'language');
    await page.goto('/settings');
    const picker = page.getByTestId('language-select').filter({ visible: true });
    await expect(picker).toContainText('English');
    await expect(page.getByRole('option')).toHaveCount(0);

    await picker.click();
    const options = page.getByRole('option');
    await expect(options).toHaveText(['English', 'Tiếng Việt', 'Français', 'Deutsch', 'Español', '中文（简体）', '日本語', '한국어']);
    await expect(page.getByRole('option', { name: 'English', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('option', { name: 'English', exact: true }).locator('svg')).toBeVisible();
    await expect(page.getByRole('option', { name: 'Deutsch', exact: true }).locator('svg')).toHaveCount(0);

    await page.getByRole('option', { name: 'Tiếng Việt', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
    await expect(picker).toContainText('Tiếng Việt');
  });

  test('is small on the public pages too', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByTestId('language-select')).toHaveText('EN');
    await page.goto('/welcome');
    await expect(page.getByTestId('language-select')).toHaveText('EN');
    expect((await page.getByTestId('language-select').boundingBox()).width).toBeLessThan(90);
  });
});

test('the sheet of the menu has the other pages, how the app looks, and the way out', async ({ page }, testInfo) => {
  await register(page, testInfo, 'more');

  const more = await openMore(page);
  // The menu of a wide screen has Budgets and Reports already
  const names = isPhone(testInfo) ? ['Budgets', 'Reports', 'Wallets', 'Settings'] : ['Wallets', 'Categories', 'Settings'];
  for (const name of names) await expect(more.getByRole('link', { name, exact: true })).toBeVisible();

  // The theme: the page changes at once, and the sheet stays open
  await themeButton(page, 'Dark').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(themeButton(page, 'Dark')).toHaveAttribute('aria-pressed', 'true');
  await themeButton(page, 'Light').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(more).toBeVisible();

  await more.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(more).toBeHidden();
  await expect(page).toHaveURL(/\/settings$/);

  // The keys, from Settings
  await settingsLine(page, 'Keyboard shortcuts').getByRole('button').click();
  const shortcuts = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(shortcuts.getByText('Open the search')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(shortcuts).toBeHidden();

  await (await openMore(page)).getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
});

test.describe('the small helpers', () => {
  test('a thin bar shows along the top while data is on its way', async ({ page }, testInfo) => {
    await register(page, testInfo, 'bar');
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    let reached;
    const requestStarted = new Promise((resolve) => {
      reached = resolve;
    });
    // Something that the Dashboard has not brought along already
    await page.route((url) => url.pathname === '/api/recurring', async (route) => {
      reached();
      await gate;
      await route.continue();
    });

    await page.goto('/budgets');
    await expect(page.getByRole('heading', { name: 'Budgets', level: 1 })).toBeVisible();
    await (await openMore(page)).getByRole('link', { name: 'Recurring' }).click();

    // The request is on its way and held back: the bar stays until it is let through
    await requestStarted;
    const bar = page.getByTestId('top-progress');
    await expect(bar).toBeVisible();
    const box = await bar.boundingBox();
    expect(box.y).toBe(0);
    expect(box.height).toBeLessThanOrEqual(4);

    release();
    await expect(bar).toBeHidden();
  });

  test('Skip to content is the first stop of the Tab key, and moves the focus to the page', async ({ page }, testInfo) => {
    await register(page, testInfo, 'skiplink');
    await page.goto('/budgets');
    await expect(page.getByRole('heading', { name: 'Budgets', level: 1 })).toBeVisible();

    const link = page.getByRole('link', { name: 'Skip to content' });
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport();

    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toBeFocused();
    await expect(page).toHaveURL(/\/budgets$/);
    await expect(link).not.toBeInViewport();
  });

  test('About, Privacy and Terms open from the footer of /welcome, follow the language and have a way back', async ({ page }) => {
    await page.goto('/welcome');
    const footer = page.getByRole('contentinfo');

    for (const [name, path] of [['About', '/about'], ['Privacy', '/privacy'], ['Terms', '/terms']]) {
      await footer.getByRole('link', { name, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
      await expect(page).toHaveTitle(`${name} · Ledgerling`);
      await page.getByRole('banner').getByRole('link', { name: 'Ledgerling' }).click();
      await expect(page).toHaveURL(/\/welcome$/);
    }

    await page.goto('/privacy');
    await page.getByTestId('language-select').click();
    await page.getByRole('option', { name: 'Tiếng Việt', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Quyền riêng tư', level: 1 })).toBeVisible();
  });
});

for (const { label, width, height } of [
  { label: '1440px', width: 1440, height: 900 },
  { label: '390px', width: 390, height: 844 },
]) {
  test(`nothing scrolls sideways at ${label}`, async ({ page }, testInfo) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height });
    await register(page, testInfo, `size${width}`);

    for (const path of ['/', '/settings', '/reports', '/welcome', '/about', '/privacy', '/terms']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      expect(await bodyWidthFits(page), `${path} at ${label}`).toBe(true);
    }
  });
}
