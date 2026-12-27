import { useEffect, useState } from 'react';

// Wait this long after the last key before searching, so one request is sent per word and not per letter.
const SEARCH_DELAY_MS = 300;

// What is typed in a search box. q is the search that is on, change({ q }) starts another one; for the list of transactions
// both live in the address (pages/transactions/useTransactionFilters.ts).
type Change = (changes: { q: string }, options: { replace: boolean }) => void;

export function useSearchText(q: string, change: Change) {
  const [text, setText] = useState(q);
  const [known, setKnown] = useState(q); // the search of the address that the text was compared with
  const [sent, setSent] = useState<string | null>(null); // the one the box itself just put in the address

  // The address changed on its own (Clear filters, the Back button, a pasted link): show its search in the box.
  // When the new q is the one the box just sent, the box is left alone: the user may have typed another letter
  // while the address was updating, and copying the older q back would erase that letter.
  if (q !== known) {
    setKnown(q);
    setSent(null);
    if (q !== sent && text.trim() !== q) setText(q);
  }

  // Copy the text into the address once the user stopped typing for a moment.
  // replace: true so every pause does not add an entry to the browser history.
  useEffect(() => {
    const typed = text.trim();
    if (typed === q) return undefined;
    const timer = setTimeout(() => {
      setSent(typed);
      change({ q: typed }, { replace: true });
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, q, change]);

  return [text, setText] as const;
}
