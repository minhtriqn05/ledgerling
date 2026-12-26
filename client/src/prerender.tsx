import { prerenderToNodeStream } from 'react-dom/static';
import { text } from 'node:stream/consumers';
import Root from './Root.tsx';
import i18n, { loadTexts } from './i18n/index.ts';

// Draws the page of the address as HTML, in English. Only the build runs this (scripts/drawPage.mjs), in a window without a screen.
// title: the key of the title of the page.
export async function draw(title: string) {
  await loadTexts('welcome');
  const { prelude } = await prerenderToNodeStream(<Root />, {
    onError(error) {
      throw error;
    },
  });
  return { title: i18n.t(title), html: await text(prelude) };
}
