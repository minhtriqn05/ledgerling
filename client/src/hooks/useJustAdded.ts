import { useState } from 'react';
import { isNew, type Item } from '../data/patch.ts';

// For a row or a card of a list: true when it appears because somebody just added it, so only that one comes in with a
// movement ([data-fresh] in styles/global.css). It stays true when the API gives it its id: the movement is not cut short.
export function useJustAdded(item: Item) {
  const [justAdded] = useState(() => isNew(item));
  return justAdded;
}
