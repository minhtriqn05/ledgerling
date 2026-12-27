// Whether a test runs on a phone (the "mobile" project on Chrome and the iPhone one on Safari): the app then shows
// its phone layout, with a bar at the bottom and a menu instead of the sidebar, and cards instead of tables.
export const isPhone = (testInfo) => Boolean(testInfo.project.use.isMobile);

// On a phone the menu is behind the last place of the bar at the bottom; on a wide screen the sidebar is always there.
// Right after a reload there is neither of them yet, so the menu is waited for before the look at its button.
export async function openMenuIfNeeded(page) {
  await page.locator('#main-menu').waitFor({ state: 'attached' });
  const menuButton = page.locator('button[aria-controls="main-menu"][aria-expanded="false"]');
  if (await menuButton.isVisible()) await menuButton.click();
}

// The page behind the open menu of a phone can be used again
export async function closeMenuIfNeeded(page) {
  const menuButton = page.locator('button[aria-controls="main-menu"][aria-expanded="true"]');
  if (await menuButton.isVisible()) await menuButton.click();
}
