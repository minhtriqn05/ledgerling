import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useCommandKey, useHotkeys } from '../../hooks/useHotkeys.js';

// Which of the dialogs every signed-in page shares are open: quickAdd, shortcuts and palette (the command palette), with
// the keys that open them. Two can be open for a moment: the palette leaves while the dialog chosen in it comes.
export function useSharedDialogs() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [open, setOpen] = useState({ quickAdd: false, shortcuts: false, palette: false });
  const show = (name) => setOpen((current) => ({ ...current, [name]: true }));
  const hide = (name) => setOpen((current) => ({ ...current, [name]: false }));

  useHotkeys({ n: () => show('quickAdd'), '?': () => show('shortcuts') });

  // Ctrl+K: also while typing in a field, but never on top of another dialog
  useCommandKey(() => {
    if (open.palette) hide('palette');
    else if (!document.querySelector('dialog[open]')) show('palette');
  });

  // The "Add transaction" shortcut of the installed app opens /?quickAdd=1 (see the manifest in vite.config.js).
  // The address is cleaned up at once, so a page reload does not open the dialog again.
  useEffect(() => {
    if (!new URLSearchParams(search).has('quickAdd')) return;
    setOpen((current) => ({ ...current, quickAdd: true }));
    navigate(pathname, { replace: true });
  }, [search, pathname, navigate]);

  return { open, show, hide };
}
