import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { firstFile } from './scripts/firstFile.js';
import { hoverOnly } from './scripts/hoverOnly.js';
import { localeParts } from './scripts/localeParts.js';
import { pagesInAdvance } from './scripts/pagesInAdvance.js';
import { reactPlugins } from './scripts/reactPlugins.js';
import { sharedParts } from './scripts/sharedParts.js';
import { siteAddress } from './scripts/siteAddress.js';

// index.html holds its address-dependent tags (Open Graph, Twitter card, canonical link) with __SITE_URL__ in them,
// because those tags need the full address of the site. This plugin writes the real address in at build time
// (scripts/siteAddress.js: VITE_SITE_URL, else the production address Vercel gives the build, else the live app).
function siteUrl(address) {
  return {
    name: 'ledgerling-site-url',
    transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', address),
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const address = siteAddress({ ...process.env, ...env });

  const css = { postcss: { plugins: [hoverOnly()] } };

  return {
    css,
    // manifest: which files belong to which page, for pagesInAdvance
    build: { manifest: true, rolldownOptions: { output: { codeSplitting: sharedParts() } } },
    plugins: [
      siteUrl(address),
      firstFile(),
      localeParts(),
      ...reactPlugins(),
      // Before the service worker, which keeps a list of all files
      pagesInAdvance({ mode, address, css }),
      VitePWA({
        // New deploys are downloaded in the background and activated automatically
        registerType: 'autoUpdate',
        // The small script that registers the service worker waits for the page (defer), so it never holds back the first paint
        injectRegister: 'script-defer',
        includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png'],
        manifest: {
          name: 'Ledgerling',
          short_name: 'Ledgerling',
          description: 'Personal expense tracker',
          theme_color: '#07090b',
          background_color: '#07090b',
          display: 'standalone',
          start_url: '/',
          icons: [
            { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
          // Long-press the installed app's icon. AppLayout opens Quick add for this address.
          shortcuts: [
            {
              name: 'Add transaction',
              short_name: 'Add',
              description: 'Open Quick add',
              url: '/?quickAdd=1',
              icons: [{ src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
          ],
          // "Share" in another app sends a text to Quick add (useSharedDialogs.ts). Not to /: whoever is signed out would land on the
          // landing page, while any other page is still opened after the login. Where a system cannot do it, nothing shows.
          share_target: { action: '/transactions', method: 'GET', params: { text: 'shared' } },
        },
        // The built app files are precached. The answers of the API are not: the app keeps them itself (src/data/storage.ts).
        workbox: {
          // A new deploy takes over at once (autoUpdate). Written here because the plugin only sets them by itself
          // when injectRegister is left on 'auto'.
          skipWaiting: true,
          clientsClaim: true,
          navigateFallbackDenylist: [/^\/api/],
          // The fonts and the drawings of the avatars too, so the app looks the same without internet
          globPatterns: ['**/*.{js,css,html}', 'assets/*.{woff2,svg}'],
          // The terraces of each light of the day (components/Scene and the landing page) are kept from the first time they are
          // seen: all of them would make every install two megabytes larger
          runtimeCaching: [
            {
              urlPattern: /\/assets\/(?:night|dawn|noon|dusk)-(?:panel|tall|wide)-[\w-]+\.webp$/,
              handler: 'CacheFirst',
              options: { cacheName: 'scene', expiration: { maxEntries: 24 } },
            },
          ],
        },
      }),
    ],
  };
});
