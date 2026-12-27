import type { KeyboardEvent } from 'react';

export const menuItems = (menu: HTMLElement | null) => [...(menu?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];

// The keyboard of any menu: the arrows go up and down (and around at the ends), a letter goes to the next item that begins
// with it, Tab leaves, Escape leaves and goes back to where the menu was opened.
export function menuKeys(event: KeyboardEvent<HTMLElement>, menu: HTMLElement | null, close: () => void, goBack: () => void) {
  const list = menuItems(menu);
  const index = list.indexOf(document.activeElement as HTMLElement); // -1 for anything else
  const moves: Record<string, number> = {
    ArrowDown: (index + 1) % list.length,
    ArrowUp: (index - 1 + list.length) % list.length,
    Home: 0,
    End: list.length - 1,
  };

  if (event.key in moves) {
    event.preventDefault();
    list[moves[event.key]!]?.focus();
  } else if (event.key === 'Escape') {
    // Only this menu: what it stands in stays open
    event.preventDefault();
    event.stopPropagation();
    goBack();
  } else if (event.key === 'Tab') {
    close();
  } else if (/^\p{L}$/u.test(event.key) && !event.ctrlKey && !event.metaKey) {
    const after = [...list.slice(index + 1), ...list.slice(0, index + 1)];
    after.find((item) => item.textContent.trim().toLowerCase().startsWith(event.key.toLowerCase()))?.focus();
  }
}
