import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import i18n from '../../i18n/index.ts';
import PreferencesSync from './PreferencesSync.tsx';
import { updatePreferences } from '../../api/users.ts';
import { useAuth } from '../../context/AuthContext.tsx';

vi.mock('../../api/users.ts', () => ({ updatePreferences: vi.fn() }));
vi.mock('../../context/AuthContext.tsx', () => ({ useAuth: vi.fn() }));
const setTheme = vi.fn();
vi.mock('../../context/ThemeContext.tsx', () => ({ useTheme: () => ({ setTheme }) }));

const updateUser = vi.fn();

function signedIn(preferences) {
  useAuth.mockReturnValue({ user: { _id: 'u1', preferences }, updateUser });
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  updatePreferences.mockReset();
  updatePreferences.mockResolvedValue({ _id: 'u1' });
  updateUser.mockReset();
  setTheme.mockReset();
});

afterEach(() => i18n.changeLanguage('en'));

describe('PreferencesSync', () => {
  it('applies the theme and the language saved on the account when someone is signed in', async () => {
    signedIn({ theme: 'dark', language: 'vi' });
    render(<PreferencesSync />);

    expect(setTheme).toHaveBeenCalledWith('dark');
    await waitFor(() => expect(i18n.resolvedLanguage).toBe('vi'));
    // That language came from the account, so it is not sent back
    expect(updatePreferences).not.toHaveBeenCalled();
  });

  // The app opens with what this device knows about the person; the API answers a moment later (checked)
  describe('once the API has answered', () => {
    async function answers(preferences) {
      useAuth.mockReturnValue({ user: { _id: 'u1', preferences }, updateUser, checked: true });
    }

    it('applies what was chosen on another device since the last visit', async () => {
      signedIn({ theme: 'dark', language: 'vi' });
      const { rerender } = render(<PreferencesSync />);
      await waitFor(() => expect(i18n.resolvedLanguage).toBe('vi'));

      answers({ theme: 'light', language: 'de' });
      rerender(<PreferencesSync />);
      expect(setTheme).toHaveBeenLastCalledWith('light');
      await waitFor(() => expect(i18n.resolvedLanguage).toBe('de'));
      expect(updatePreferences).not.toHaveBeenCalled();
    });

    it('leaves what was chosen here in the meantime', async () => {
      signedIn({ theme: 'dark', language: 'en' });
      const { rerender } = render(<PreferencesSync />);
      await i18n.changeLanguage('fr');
      setTheme.mockClear();

      // The API had worked this out before it heard of the change
      answers({ theme: 'dark', language: 'en' });
      rerender(<PreferencesSync />);
      expect(setTheme).not.toHaveBeenCalled();
      expect(i18n.resolvedLanguage).toBe('fr');
      await i18n.changeLanguage('en');
      expect(updatePreferences.mock.calls).toEqual([[{ language: 'fr' }], [{ language: 'en' }]]);
    });
  });

  it('keeps the language of this device when the account never chose one', () => {
    signedIn({ theme: 'system' });
    render(<PreferencesSync />);

    expect(i18n.resolvedLanguage).toBe('en');
    expect(setTheme).toHaveBeenCalledWith('system');
    expect(updatePreferences).not.toHaveBeenCalled();
  });

  it('does nothing when nobody is signed in, and does not save a language change', async () => {
    useAuth.mockReturnValue({ user: null, updateUser });
    render(<PreferencesSync />);
    await i18n.changeLanguage('de');

    expect(setTheme).not.toHaveBeenCalled();
    expect(updatePreferences).not.toHaveBeenCalled();
  });

  it('leaves the theme and the language of this device in the demo, and saves no change there', async () => {
    await i18n.changeLanguage('ko');
    const user = { _id: 'demo', isDemo: true, preferences: { theme: 'light', language: 'vi' } };
    useAuth.mockReturnValue({ user, updateUser, checked: true });
    render(<PreferencesSync />);
    expect(setTheme).not.toHaveBeenCalled();
    expect(i18n.resolvedLanguage).toBe('ko');

    await i18n.changeLanguage('fr');
    expect(updatePreferences).not.toHaveBeenCalled();
  });

  it('saves a language change made while signed in, and updates the user with the answer', async () => {
    signedIn({ theme: 'light', language: 'vi' });
    render(<PreferencesSync />);
    await waitFor(() => expect(i18n.resolvedLanguage).toBe('vi'));

    await i18n.changeLanguage('ja');

    await waitFor(() => expect(updatePreferences).toHaveBeenCalledWith({ language: 'ja' }));
    await waitFor(() => expect(updateUser).toHaveBeenCalledWith({ _id: 'u1' }));
    expect(updatePreferences).toHaveBeenCalledTimes(1);
  });

  it('does not send the same language twice', async () => {
    signedIn({ theme: 'light' });
    render(<PreferencesSync />);

    await i18n.changeLanguage('fr');
    await waitFor(() => expect(updatePreferences).toHaveBeenCalledTimes(1));
    await i18n.changeLanguage('fr');
    expect(updatePreferences).toHaveBeenCalledTimes(1);
  });

  it('survives a failed save', async () => {
    signedIn({ theme: 'light' });
    updatePreferences.mockRejectedValue(new Error('offline'));
    render(<PreferencesSync />);

    await i18n.changeLanguage('es');
    await waitFor(() => expect(updatePreferences).toHaveBeenCalledTimes(1));
    expect(i18n.resolvedLanguage).toBe('es');
    expect(updateUser).not.toHaveBeenCalled();
  });
});
