import type { Preferences } from '../api/types.ts';
import { daylight, type Daylight } from './daylight.ts';
import type { ResolvedTheme } from './theme.ts';

// The light over the valley behind every page. It follows the clock, or stays at the hour somebody has chosen (Settings and More).
// The choice is kept like the theme: on this device, and on the account.
export type SceneLight = Preferences['daylight'];
export const SCENE_LIGHTS: SceneLight[] = ['hour', 'dawn', 'noon', 'dusk'];
const SCENE_LIGHT_KEY = 'ledgerling.daylight';

export const isSceneLight = (value: unknown): value is SceneLight => SCENE_LIGHTS.some((light) => light === value);

const listeners = new Set<() => void>();

function read(): SceneLight {
  try {
    const stored = localStorage.getItem(SCENE_LIGHT_KEY);
    return isSceneLight(stored) ? stored : 'hour';
  } catch {
    return 'hour';
  }
}

let chosen: SceneLight | undefined;
export const chosenLight = () => (chosen ??= read());

export function chooseLight(next: SceneLight) {
  chosen = next;
  try {
    localStorage.setItem(SCENE_LIGHT_KEY, next);
  } catch {
    // Without storage it holds until the page is closed
  }
  listeners.forEach((tell) => tell());
}

export function onLightChange(tell: () => void) {
  listeners.add(tell);
  return () => listeners.delete(tell);
}

// The dark theme is always the night. With the light theme the evening keeps the last light of the day.
export function lightOver(theme: ResolvedTheme, choice: SceneLight, now?: Date): Daylight {
  if (theme === 'dark') return 'night';
  if (choice !== 'hour') return choice;
  const hour = daylight(now);
  return hour === 'night' ? 'dusk' : hour;
}
