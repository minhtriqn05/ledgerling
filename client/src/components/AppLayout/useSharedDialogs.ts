import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useDialogs } from '../../hooks/useDialogs.ts';
import { useCommandKey, useHotkeys } from '../../hooks/useHotkeys.ts';

// The "Add transaction" shortcut of the installed app opens /?quickAdd=1 (see the manifest in vite.config.js)
const asksForQuickAdd = (search: string) => new URLSearchParams(search).has('quickAdd');

// The dialogs every signed-in page shares: quickAdd, shortcuts and palette (the command palette), with the keys that open them
export function useSharedDialogs() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const dialogs = useDialogs(asksForQuickAdd(search) ? 'quickAdd' : undefined);

  useHotkeys({ n: () => dialogs.open('quickAdd'), '?': () => dialogs.open('shortcuts') });

  // Ctrl+K: also while typing in a field, but never on top of another dialog
  useCommandKey(() => {
    const palette = dialogs.list.find(({ name }) => name === 'palette');
    if (palette) dialogs.close(palette.id);
    else if (!document.querySelector('dialog[open]')) dialogs.open('palette');
  });

  // The address is cleaned up at once, so a page reload does not open Quick add again
  useEffect(() => {
    if (asksForQuickAdd(search)) navigate(pathname, { replace: true });
  }, [search, pathname, navigate]);

  return dialogs;
}
