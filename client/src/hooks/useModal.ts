import { useLayoutEffect, useRef, type RefObject } from 'react';
import { lastPressed, noteFocusReturn } from '../utils/strayClicks.ts';

interface Opener {
  element: HTMLElement;
  name: string | null;
}

const nameOf = (element: Element) => element.getAttribute('aria-label') ?? element.textContent;

// The button that opened the dialog. Something that could not be deleted is drawn again, and its button is a new one then.
function findOpener({ element, name }: Opener) {
  if (element.isConnected) return element;
  return [...document.querySelectorAll('button')].find((button) => nameOf(button) === name);
}

// Opens a <dialog> for as long as `open` is true. The browser keeps the keyboard inside it, closes the page behind to the
// mouse, and gives the focus back to what had it when the dialog closes. For that the dialog must still be in the page:
// the clean-up of a layout effect runs before React takes it out.
export function useModal(dialogRef: RefObject<HTMLDialogElement | null>, open = true) {
  const opener = useRef<Opener | null>(null); // of the first time: a dialog that was out of sight comes back by itself
  useLayoutEffect(() => {
    if (!open) return undefined;
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    // Safari gives a button that is clicked no focus
    const active = document.activeElement;
    const element = (active === document.body ? lastPressed() : active) as HTMLElement | null;
    if (element && !opener.current) opener.current = { element, name: nameOf(element) };
    dialog.showModal();
    // React's autoFocus runs before the dialog is open, so it does not work here. An element marked with data-autofocus
    // gets the focus instead; without one, the browser focuses the first button (the X).
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => {
      dialog.close();
      // The browser had nothing to give it back to
      const now = document.activeElement;
      if (opener.current && (now === document.body || dialog.contains(now))) findOpener(opener.current)?.focus({ preventScroll: true });
      noteFocusReturn();
    };
  }, [dialogRef, open]);
}
