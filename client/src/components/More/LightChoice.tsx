import { useTranslation } from 'react-i18next';
import { useTheme } from '../../context/ThemeContext.tsx';
import { useLightChoice } from '../../hooks/useLightChoice.ts';
import { useThemeChoice } from '../../hooks/useThemeChoice.ts';
import { SCENE_LIGHTS, type SceneLight } from '../../utils/sceneLight.ts';
import SegmentedControl from '../SegmentedControl/SegmentedControl.tsx';

// The hour over the valley: the real one, or always the same. In More and in Settings.
export default function LightChoice() {
  const { t } = useTranslation();
  const { resolvedTheme } = useTheme();
  const theme = useThemeChoice();
  const { light, choose } = useLightChoice();

  // The dark theme is always the night: whoever picks a morning wants to see it
  function pick(next: SceneLight) {
    if (resolvedTheme === 'dark') void theme.choose('light');
    void choose(next);
  }

  return (
    <SegmentedControl
      block
      label={t('settings.appearance.daylight')}
      options={SCENE_LIGHTS.map((value) => ({ value, label: t(`settings.appearance.lights.${value}`) }))}
      value={light}
      onChange={pick}
    />
  );
}
