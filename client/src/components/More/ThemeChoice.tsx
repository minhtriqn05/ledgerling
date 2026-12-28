import { useTranslation } from 'react-i18next';
import { useThemeChoice } from '../../hooks/useThemeChoice.ts';
import { THEME_OPTIONS } from '../../utils/theme.ts';
import SegmentedControl from '../SegmentedControl/SegmentedControl.tsx';

// Light, dark, or as the device says. In More and in Settings.
export default function ThemeChoice() {
  const { t } = useTranslation();
  const { theme, choose } = useThemeChoice();
  return (
    <SegmentedControl
      block
      label={t('settings.appearance.title')}
      options={THEME_OPTIONS.map(({ value }) => ({ value, label: t(`settings.appearance.${value}`) }))}
      value={theme}
      onChange={(next, button) => void choose(next, button)}
    />
  );
}
