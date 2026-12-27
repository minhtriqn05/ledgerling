import { useSyncExternalStore } from 'react';

const never = () => () => {};

// False while the page is drawn by the build and while the browser takes that over (scripts/pagesInAdvance.js), true from then on.
// For what the build cannot know, such as which day it is: a page that differs from what was drawn is thrown away by React.
export function useDrawnHere() {
  return useSyncExternalStore(never, () => true, () => false);
}
