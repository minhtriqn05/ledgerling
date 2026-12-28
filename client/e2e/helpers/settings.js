// The Settings page: every part is on it, one line for each thing that can be changed.

// A line, by the words it starts with: settingsLine(page, 'Sessions')
export const settingsLine = (page, name) => page.locator('main li').filter({ has: page.locator('b', { hasText: new RegExp(`^${name}$`) }) });

// Light, dark, or like the device: on the Settings page and in the "More" sheet
export const themeButton = (page, name) => page.getByRole('group', { name: 'Appearance', exact: true }).getByRole('button', { name, exact: true });
