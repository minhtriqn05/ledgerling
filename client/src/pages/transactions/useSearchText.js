import { useEffect, useRef, useState } from 'react';

// Wait this long after the last key before searching, so one request is sent per word and not per letter.
const SEARCH_DELAY_MS = 300;

// What is typed in the search box. q is the search in the address, change() writes it there (see useTransactionFilters).
export function useSearchText(q, change) {
  const [text, setText] = useState(q);
  // The text the box itself just put in the address (null when none is on its way), see the two effects
  const sent = useRef(null);

  // Copy the text into the address once the user stopped typing for a moment.
  // replace: true so every pause does not add an entry to the browser history.
  useEffect(() => {
    const timer = setTimeout(() => {
      const typed = text.trim();
      if (typed === q) return;
      sent.current = typed;
      change({ q: typed }, { replace: true });
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, q, change]);

  // The address changed on its own (Clear filters, the Back button, a pasted link): show its search in the box.
  // When the new q is the one the box just sent, the box is left alone: the user may have typed another letter
  // while the address was updating, and copying the older q back would erase that letter.
  useEffect(() => {
    const sentByTheBox = q === sent.current;
    sent.current = null;
    if (sentByTheBox) return;
    setText((current) => (current.trim() === q ? current : q));
  }, [q]);

  return [text, setText];
}
