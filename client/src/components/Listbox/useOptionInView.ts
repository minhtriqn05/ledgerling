import { useEffect } from 'react';

// Keeps the highlighted option in view while the arrow keys go through a list that scrolls.
// id: the id of that option, undefined when none is highlighted.
export function useOptionInView(id: string | undefined) {
  useEffect(() => {
    // jsdom has no scrollIntoView
    if (id) document.getElementById(id)?.scrollIntoView?.({ block: 'nearest' });
  }, [id]);
}
