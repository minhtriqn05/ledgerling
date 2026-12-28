import type { Goal } from '../api/types.ts';

// The landscapes of the savings goals. Each has four pictures in assets/app/funds: as it is at first (-start), when the target is
// reached (-full), which place changes before which other one (-order), and a small one to choose from (-small). Their names and
// sentences are goals.scenes in the locales.
export const GOAL_SCENES = [
  'beach', 'bay', 'blossom', 'tea', 'snow', 'lavender', 'city', 'autumn', 'aurora', 'pines', 'balloons', 'terraces', 'hillside', 'farmhouse',
] as const;
export type GoalScene = (typeof GOAL_SCENES)[number];

// It is night there in both themes: its words are always light, and the dark theme does not darken it again
export const isNightScene = (scene: GoalScene) => scene === 'city' || scene === 'aurora';

// The rice of these turns yellow at the very end
export const isRiceScene = (scene: GoalScene) => scene === 'terraces' || scene === 'hillside' || scene === 'farmhouse';

// A goal from before there were landscapes gets one by its id, so it is the same on every device
export function sceneOf({ _id, scene }: Pick<Goal, '_id'> & { scene?: Goal['scene'] }): GoalScene {
  if (scene) return scene;
  const sum = [..._id].reduce((total, letter) => (total * 31 + letter.charCodeAt(0)) % 9973, 7);
  return GOAL_SCENES[sum % GOAL_SCENES.length]!;
}

// For a new goal: one that no other goal has yet
export function freeScene(goals: Parameters<typeof sceneOf>[0][]): GoalScene {
  const taken = new Set(goals.map(sceneOf));
  return GOAL_SCENES.find((scene) => !taken.has(scene)) ?? GOAL_SCENES[goals.length % GOAL_SCENES.length]!;
}
