import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useDialogs } from '../../hooks/useDialogs.ts';
import { useCommandKey, useHotkeys } from '../../hooks/useHotkeys.ts';

// The installed app opens the entry sheet by its address (the manifest in vite.config.js): /?quickAdd=1 is the shortcut of its icon, and
// ?shared=… brings the text another app has shared, such as the message of a bank. Returns the line to start with, or null.
const LONGEST_LINE = 200; // as long as the field
function lineIn(search: string) {
  const asked = new URLSearchParams(search);
  const shared = asked.get('shared')?.replace(/\s+/g, ' ').trim();
  return shared ? shared.slice(0, LONGEST_LINE) : asked.has('quickAdd') ? '' : null;
}

// The dialogs every signed-in page shares: entry, details, more, shortcuts and palette (the search), with the keys that open them
export function useSharedDialogs() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const line = lineIn(search);
  const dialogs = useDialogs(line === null ? undefined : 'entry', { line: line ?? '' });

  useHotkeys({ n: () => dialogs.open('entry'), '/': () => dialogs.open('palette'), '?': () => dialogs.open('shortcuts') });

  // Ctrl+K: also while typing in a field, but never on top of another dialog
  useCommandKey(() => {
    const palette = dialogs.list.find(({ name }) => name === 'palette');
    if (palette) dialogs.close(palette.id);
    else if (!document.querySelector('dialog[open]')) dialogs.open('palette');
  });

  // The address is cleaned up at once, so a page reload does not open it again
  useEffect(() => {
    if (/[?&](?:quickAdd|shared)=/.test(search)) navigate(pathname, { replace: true });
  }, [search, pathname, navigate]);

  return dialogs;
}
