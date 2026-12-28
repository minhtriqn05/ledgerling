import { useEffect, useEffectEvent, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { Preferences } from '../../api/types.ts';
import { updatePreferences } from '../../api/users.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useTheme } from '../../context/ThemeContext.tsx';
import { chooseLight, isSceneLight } from '../../utils/sceneLight.ts';
import { isTheme } from '../../utils/theme.ts';

// Keeps the device and the account in step. It draws nothing.
// - When a person signs in (or the page opens with a saved session), the theme, the light of the scenes and the language saved on
//   the account are applied here, so the app looks the same on every device. A language that was never chosen is not
//   saved on the account, and this device keeps the one it has.
// - The app opens with what this device knows about the person. What was changed on another device since then is applied
//   when the API has answered.
// - When the language is changed while signed in (the language picker), it is saved on the account.
// The theme and the light are saved by the hooks that change them (useThemeChoice, useLightChoice).
// The demo account belongs to all its visitors at once: each keeps what their own device has.
export default function PreferencesSync() {
  const { i18n } = useTranslation();
  const { user, updateUser, checked } = useAuth();
  const account = user?.isDemo ? null : user;
  const { setTheme } = useTheme();
  // The language the account is known to have, so applying it here does not send it back
  const savedLanguage = useRef<string | null>(null);
  // The preferences that were applied here last
  const applied = useRef<Partial<Preferences>>({});
  const userId = account?._id;

  // Only what the account says anew: a choice somebody has made here in the meantime stays
  const applySaved = useEffectEvent(() => {
    const { theme, daylight, language }: Partial<Preferences> = account?.preferences ?? {};
    const before = applied.current;
    applied.current = { theme, daylight, language };
    if (isTheme(theme) && theme !== before.theme) setTheme(theme);
    if (isSceneLight(daylight) && daylight !== before.daylight) chooseLight(daylight);
    if (!language || language === before.language) return;
    savedLanguage.current = language;
    if (language !== i18n.resolvedLanguage) i18n.changeLanguage(language);
  });

  // When another person (or nobody) becomes the user
  useEffect(() => {
    savedLanguage.current = null;
    applied.current = {};
    applySaved();
  }, [userId]);

  // When the API has said who is signed in. Any later copy of the same user changes nothing here.
  useEffect(() => {
    if (checked) applySaved();
  }, [checked]);

  useEffect(() => {
    if (!userId) return;

    function handleLanguageChanged(language: string) {
      if (language === savedLanguage.current) return;
      savedLanguage.current = language;
      // A failure is not worth a message: the language works on this device, and the next change tries again
      updatePreferences({ language: language as Preferences['language'] }) // the picker offers only these
        .then(updateUser)
        .catch(() => {
          savedLanguage.current = null;
        });
    }
    i18n.on('languageChanged', handleLanguageChanged);
    return () => i18n.off('languageChanged', handleLanguageChanged);
  }, [userId, i18n, updateUser]);

  return null;
}
