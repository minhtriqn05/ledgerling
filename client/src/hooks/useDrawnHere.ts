import { useSyncExternalStore } from 'react';

const never = () => () => {};

// False in a page that was drawn in advance (scripts/pagesInAdvance.js), and until React has taken it over; true right after that.
// For what only the device of the visitor knows, such as the hour: the drawn page must not decide it.
export const useDrawnHere = () => useSyncExternalStore(never, () => true, () => false);
