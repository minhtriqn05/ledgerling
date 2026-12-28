import { useEffect, useLayoutEffect, useRef } from 'react';

// The keys work from the moment the page is on screen (useLayoutEffect). With useEffect there was a gap after that, and a key that was
// pressed in it did nothing.

// True when a shortcut key must be ignored: the user is typing, holds a modifier, or a dialog is open.
//   - typing: in an <input>, <textarea>, <select> or an editable element, "n" is just a letter
//   - Ctrl / Cmd / Alt: those combinations belong to the browser ("?" and "/" need Shift on some keyboards, so Shift is fine)
//   - an open <dialog>: the page behind a dialog must not react
export function shouldIgnoreHotkey(event: KeyboardEvent, doc: Pick<Document, 'querySelector'> = document) {
  if (event.defaultPrevented || event.isComposing) return true;
  if (event.ctrlKey || event.metaKey || event.altKey) return true;

  const target = event.target as Partial<HTMLElement> | null;
  const tag = target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return true;

  return Boolean(doc.querySelector('dialog[open]'));
}

// Ctrl+K, or Cmd+K on a Mac
export function isCommandKey(event: KeyboardEvent) {
  return (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k';
}

// Calls handler() on Ctrl+K / Cmd+K, wherever the focus is. The browser has its own use for those keys, so it is told not to act.
export function useCommandKey(handler: () => void) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });

  useLayoutEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (!isCommandKey(event)) return;
      event.preventDefault();
      latest.current();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);
}

// Calls handlers[key](event) when that key is pressed outside an input and no dialog is open.
//   useHotkeys({ n: openEntry, '/': openSearch, '?': showShortcuts });
// Two keys after each other are one name: 'g t' runs when T follows G within a second. The first of them alone does nothing.
// Keys are compared as typed ("n" and "N" are the same letter; "?" and "/" are what the key types).
const SECOND_KEY_MS = 1000;
export type HotkeyHandlers = Record<string, ((event: KeyboardEvent) => void) | null | undefined>;
export function useHotkeys(handlers: HotkeyHandlers) {
  // The newest handlers are used without re-adding the listener on every render
  const latest = useRef(handlers);
  const first = useRef({ key: '', at: 0 });
  useEffect(() => {
    latest.current = handlers;
  });

  useLayoutEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (shouldIgnoreHotkey(event)) return;
      const key = event.key.toLowerCase();
      const { key: before, at } = first.current;
      const isSecond = event.timeStamp - at < SECOND_KEY_MS;
      first.current = { key, at: event.timeStamp };
      const handler = (isSecond && latest.current[`${before} ${key}`]) || latest.current[key];
      if (!handler) return;
      event.preventDefault(); // "/" must not be typed into the box it focuses
      handler(event);
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);
}
