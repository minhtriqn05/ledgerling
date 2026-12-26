import { updatePreferences } from '../api/users.ts';
import { getErrorMessage } from '../api/client.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useTheme, type Theme } from '../context/ThemeContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { revealFrom } from '../utils/coinReveal.ts';

// Choosing a theme, shared by Settings > Appearance, the user menu and the command palette.
// The page changes at once and the choice is kept in localStorage (so the next load is painted in the right colors
// from the first frame) and on the account (so it follows the person to another device).
// button: the one that was pressed. The new look spreads from it.
// If the account cannot be reached, the old theme comes back. The demo account is shared, so there the device alone keeps it.
export function useThemeChoice() {
  const { user, updateUser } = useAuth();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const toast = useToast();

  async function choose(next: Theme, button?: Element) {
    if (next === theme) return;
    const previous = theme;
    revealFrom(button, () => setTheme(next));
    if (user?.isDemo) return;
    try {
      updateUser(await updatePreferences({ theme: next }));
    } catch (err) {
      setTheme(previous);
      toast.error(getErrorMessage(err));
    }
  }

  // Light to dark and back, whatever "system" looks like right now
  function toggle() {
    return choose(resolvedTheme === 'dark' ? 'light' : 'dark');
  }

  return { theme, choose, toggle };
}
