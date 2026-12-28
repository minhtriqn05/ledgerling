import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { useTheme } from '../context/ThemeContext.tsx';
import type { Daylight } from '../utils/daylight.ts';
import { chosenLight, lightOver, onLightChange } from '../utils/sceneLight.ts';

const LOOK_EVERY_MS = 60 * 1000;
// The bar of the browser takes the color of the sky
const SKY: Record<Daylight, string> = { night: '--sky-night', dawn: '--sky-dawn', noon: '--sky-noon', dusk: '--sky-dusk' };

// The light of the scene right now. <html data-daylight> says it too: the words on the scene and the shade behind them follow it
// (styles/parts.css). fixed: a scene that always has one light.
export function useSceneLight(fixed?: Daylight) {
  const { resolvedTheme } = useTheme();
  const choice = useSyncExternalStore(onLightChange, chosenLight, () => 'hour' as const);
  const [now, setNow] = useState(() => new Date());
  const light = fixed ?? lightOver(resolvedTheme, choice, now);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), LOOK_EVERY_MS);
    return () => clearInterval(timer);
  }, []);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.daylight = light;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const before = meta?.content;
    if (meta) meta.content = getComputedStyle(root).getPropertyValue(SKY[light]).trim() || meta.content;
    return () => {
      delete root.dataset.daylight;
      if (meta && before) meta.content = before;
    };
  }, [light]);

  return light;
}
