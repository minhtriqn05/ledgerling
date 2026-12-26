import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { menuItems, menuKeys } from '../ActionMenu/menuKeys.ts';

// A menu under a button: the focus moves in, and Escape goes back to the button (the other keys: ActionMenu/menuKeys.ts).
// triggerRef goes on the button, menuRef on the role="menu".
export function useMenu() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const close = () => setOpen(false);

  useEffect(() => {
    if (open) menuItems(menuRef.current)[0]?.focus({ preventScroll: true });
  }, [open]);

  function closeAndReturnFocus() {
    close();
    triggerRef.current?.focus();
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => menuKeys(event, menuRef.current, close, closeAndReturnFocus);
  const toggle = () => setOpen((isOpen) => !isOpen);
  return { triggerRef, menuRef, open, toggle, close, closeAndReturnFocus, handleKeyDown };
}
