import { useEffect, useRef, useState } from 'react';

// A menu under a button, with the keyboard of any menu: the focus moves in, the arrows go up and down (and around at the
// ends), Escape closes it and goes back to the button. triggerRef goes on the button, menuRef on the role="menu".
export function useMenu() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const items = () => [...(menuRef.current?.querySelectorAll('[role^="menuitem"]') ?? [])];
  const close = () => setOpen(false);

  useEffect(() => {
    if (open) items()[0]?.focus({ preventScroll: true });
  }, [open]);

  function closeAndReturnFocus() {
    close();
    triggerRef.current?.focus();
  }

  function handleKeyDown(event) {
    const list = items();
    const index = list.indexOf(document.activeElement);
    const moves = {
      ArrowDown: (index + 1) % list.length,
      ArrowUp: (index - 1 + list.length) % list.length,
      Home: 0,
      End: list.length - 1,
    };
    if (event.key in moves) {
      event.preventDefault();
      list[moves[event.key]]?.focus();
    } else if (event.key === 'Escape') {
      // Only this menu: the phone menu around it stays open
      event.preventDefault();
      event.stopPropagation();
      closeAndReturnFocus();
    } else if (event.key === 'Tab') {
      close();
    }
  }

  const toggle = () => setOpen((isOpen) => !isOpen);
  return { triggerRef, menuRef, open, toggle, close, closeAndReturnFocus, handleKeyDown };
}
