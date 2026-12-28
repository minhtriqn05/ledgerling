import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Preferences } from '../../api/types.ts';
import { updatePreferences } from '../../api/users.ts';
import { getErrorMessage } from '../../api/client.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { LANGUAGES } from '../../i18n/languages.ts';
import ControlList, { ControlRow } from '../../components/ControlList/ControlList.tsx';
import LightChoice from '../../components/More/LightChoice.tsx';
import ThemeChoice from '../../components/More/ThemeChoice.tsx';
import { SideSection } from '../../components/PageSection/PageSection.tsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.tsx';
import Select from '../../components/Select/Select.tsx';

const LANGUAGE_OPTIONS = LANGUAGES.map(({ code, name }) => ({ value: code as string, label: name, lang: code }));

// The first day of the week (the calendar in Reports uses it). It moves at once and is saved on the account;
// if the account cannot be reached, it moves back.
function WeekStart() {
  const { t } = useTranslation();
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const [pending, setPending] = useState<Preferences['weekStartsOn'] | null>(null);
  const saved = user?.preferences?.weekStartsOn === 'sunday' ? 'sunday' : 'monday';

  async function choose(value: Preferences['weekStartsOn']) {
    // One change at a time: the answer to the first request must not hide the second choice
    if (pending || value === saved) return;
    setPending(value);
    try {
      updateUser(await updatePreferences({ weekStartsOn: value }));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
    setPending(null);
  }

  return (
    <SegmentedControl
      block
      label={t('settings.preferences.weekStartsOn')}
      value={pending ?? saved}
      onChange={choose}
      options={(['monday', 'sunday'] as const).map((value) => ({ value, label: t(`settings.preferences.${value}`) }))}
    />
  );
}

// How the app looks on this device: light or dark, the hour over the valley, the language, and how a week is drawn
export default function AppearancePart() {
  const { t, i18n } = useTranslation();
  return (
    <SideSection id="settings-appearance" title={t('settings.appearance.title')}>
      <ControlList>
        <ControlRow wide="choice" name={t('settings.appearance.theme')} text={t('settings.appearance.themeText')}>
          <ThemeChoice />
        </ControlRow>
        <ControlRow wide="choice" name={t('settings.appearance.daylight')} text={t('settings.appearance.daylightText')}>
          <LightChoice />
        </ControlRow>
        <ControlRow wide="field" name={t('language.label')}>
          <Select
            label={t('language.label')}
            value={i18n.resolvedLanguage}
            options={LANGUAGE_OPTIONS}
            onChange={(code) => void i18n.changeLanguage(code)}
            data-testid="language-select"
          />
        </ControlRow>
        <ControlRow wide="choice" name={t('settings.preferences.weekStartsOn')} text={t('settings.preferences.weekHint')}>
          <WeekStart />
        </ControlRow>
      </ControlList>
    </SideSection>
  );
}
