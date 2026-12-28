import { expect } from '@playwright/test';

// Whether a test runs on a phone (the "mobile" project on Chrome and the iPhone one on Safari): the app then shows its phone
// layout, with the pages in a bar at the bottom instead of the menu at the top.
export const isPhone = (testInfo) => Boolean(testInfo.project.use.isMobile);

// The pages that are always in reach: in the menu at the top, or in the bar at the bottom of a phone
const mainLinks = (page) => page.getByTestId('menu').getByRole('navigation').or(page.getByTestId('bottom-bar'));

// The sheet with the other pages, how the app looks, and the way out. On a phone two buttons open it: the picture at the top, and
// "More" in the bar at the bottom.
export async function openMore(page) {
  await page.locator('[data-more]').filter({ visible: true }).last().click();
  // The one of a moment ago may still be on its way out
  const more = page.getByTestId('more').and(page.locator(':not([inert])'));
  await expect(more).toBeVisible();
  return more;
}

// Opens a page by its name like a person does. Right after a reload there is no menu yet, so it is waited for before the look at
// what is in it: a page that has no place of its own there is behind "More".
export async function goTo(page, name) {
  await expect(mainLinks(page).locator('a[href="/"]').filter({ visible: true })).toBeVisible();
  const link = mainLinks(page).getByRole('link', { name, exact: true }).filter({ visible: true });
  if ((await link.count()) > 0) await link.click();
  else await (await openMore(page)).getByRole('link', { name, exact: true }).click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
}

export async function logOut(page) {
  await (await openMore(page)).getByRole('button', { name: 'Log out' }).click();
}

// The bell. Its name says how many notifications are unread: "Notifications, 2 unread", or just "Notifications".
export const bell = (page, unread) =>
  page.getByTestId('menu').getByRole('link', { name: unread ? `Notifications, ${unread} unread` : 'Notifications', exact: true });
