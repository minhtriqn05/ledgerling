import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';

const TYPING_PAUSE_MS = 600; // after this long without a key, the next letter starts a new text

// Puts the letters that are typed one after the other together. Returns a function: letter -> the text so far.
function useTypedText() {
  const typed = useRef<{ text: string; timer: ReturnType<typeof setTimeout> | undefined }>({ text: '', timer: undefined });

  useEffect(() => () => clearTimeout(typed.current.timer), []);

  return function addLetter(letter: string) {
    const memory = typed.current;
    clearTimeout(memory.timer);
    memory.text += letter;
    memory.timer = setTimeout(() => {
      memory.text = '';
    }, TYPING_PAUSE_MS);
    return memory.text;
  };
}

// Where a key moves the highlight of an open list
const movesFrom = (active: number, last: number): Record<string, number> => ({
  ArrowDown: Math.min(active + 1, last),
  ArrowUp: Math.max(active - 1, 0),
  Home: 0,
  End: last,
  PageDown: Math.min(active + 5, last),
  PageUp: Math.max(active - 5, 0),
});

// Space "clicks" a button when the key goes up; it was already handled when it went down
function ignoreSpace(event: KeyboardEvent) {
  if (event.key === ' ') event.preventDefault();
}

// The state of a Select: is the list open, which option is highlighted, and what the mouse and the keys on the button do.
// count: how many options there are; selectedIndex: the chosen one (-1 = none); onChoose(index): an option was picked;
// find(text, from): the next option after `from` that starts with the text (-1 = none).
interface Picker {
  count: number;
  selectedIndex: number;
  find: (text: string, from: number) => number;
  onChoose: (index: number) => void;
}

export function useOptionPicker({ count, selectedIndex, find, onChoose }: Picker) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const addLetter = useTypedText();

  const close = () => setOpen(false);

  function openAt(index: number) {
    setActive(Math.max(index, 0));
    setOpen(true);
  }

  function choose(index: number) {
    close();
    onChoose(index);
  }

  function typeAhead(letter: string) {
    const text = addLetter(letter);
    // The first letter moves past the current option (typing it again goes to the next one);
    // more letters keep the current option if it still matches.
    const current = open ? active : selectedIndex;
    const found = find(text, text.length === 1 ? current : current - 1);
    if (found >= 0) openAt(found);
  }

  function handleListKey(event: KeyboardEvent) {
    const moves = movesFrom(active, count - 1);
    if (event.key in moves) {
      event.preventDefault();
      setActive(moves[event.key]!);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose(active);
    } else if (event.key === 'Escape') {
      // Inside a dialog, Escape must close the list and not the dialog
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === 'Tab') {
      close();
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    const { key } = event;
    // Space opens the list and picks from it, so it is no part of the typed text
    if (key.length === 1 && key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      typeAhead(key);
    } else if (open) {
      handleListKey(event);
    } else if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
      event.preventDefault();
      openAt(selectedIndex);
    }
  }

  const buttonEvents = {
    onClick: (event: MouseEvent<HTMLButtonElement>) => {
      // Safari gives a button that is clicked no focus, and the keys of the open list are read there
      event.currentTarget.focus();
      if (open) close();
      else openAt(selectedIndex);
    },
    onKeyDown: handleKeyDown,
    onKeyUp: ignoreSpace,
    onBlur: close,
  };
  return { open, active, setActive, choose, close, buttonEvents };
}
