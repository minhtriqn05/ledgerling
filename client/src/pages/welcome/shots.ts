// The pictures of the app are taken from the demo account by e2e/screenshots.capture.js (npm run screenshots) and saved in
// assets/screenshots. A picture that does not exist (yet) is left out, so the page never shows a broken image.
const files = import.meta.glob<string>('../../assets/screenshots/*.webp', { eager: true, query: '?url', import: 'default' });

export const SHOT_SIZE = { width: 1440, height: 900 };

// The address of the picture of a page ('dashboard'), or undefined when there is none
export const shotOf = (key: string) => files[`../../assets/screenshots/${key}.webp`];
