// Where the build puts the pictures. The build of the app and the one that draws the pages in advance (pagesInAdvance.js) both need
// the same answer: a drawn page would otherwise look for its pictures where there are none.

// The scenes, the glass things, the pictures of the categories: src/assets/app and src/assets/welcome hold nothing else
const isPicture = (file) => file.endsWith('.webp');

// A small picture inside the code would be downloaded by everybody, also by those who never see it
export const assetsInlineLimit = (file) => (isPicture(file) ? false : undefined);

// The pictures get a folder of their own, by which the service worker knows them
export const assetFileNames = ({ names }) => `assets/${isPicture(names[0] ?? '') ? 'pictures/' : ''}[name]-[hash][extname]`;
