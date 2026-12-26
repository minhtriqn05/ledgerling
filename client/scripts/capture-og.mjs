// npm run og-image
// Opens the pages below in Playwright and saves each one as a picture:
// - public/og-image.png, what shows when the link of the app is shared (the Open Graph and Twitter tags in index.html)
// - docs/assets/social-preview.png, what GitHub shows for the link of the repository (uploaded in its settings)
import { chromium } from '@playwright/test';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

const PICTURES = [
  { source: 'og-image.html', output: join(here, '..', 'public', 'og-image.png'), width: 1200, height: 630 },
  { source: 'social-preview.html', output: join(here, '..', '..', 'docs', 'assets', 'social-preview.png'), width: 1280, height: 640 },
];

const browser = await chromium.launch();
try {
  for (const { source, output, width, height } of PICTURES) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await page.goto(pathToFileURL(join(here, source)).href, { waitUntil: 'load' });
    // The web font is requested from Google Fonts; offline, the page falls back to the system font
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: output, clip: { x: 0, y: 0, width, height } });
    await page.close();
    console.log(`Saved ${output}`);
  }
} finally {
  await browser.close();
}
