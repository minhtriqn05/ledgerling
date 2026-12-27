import type MotionFeatures from './motionFeatures.ts';

// The first screen is drawn without the code that moves things: <LazyMotion> in main.tsx asks for it right after. (Only the
// landing page waits for it, config/pages.ts.)
// Until it is here, and for good when its download fails, every part simply appears and disappears (useStill.ts).
type Features = typeof MotionFeatures;
let features: Features | null = null;

export const getMotionFeatures = () => features;

export async function loadMotion() {
  try {
    features = (await import('./motionFeatures.ts')).default;
  } catch {
    // Nothing to do: see above
  }
  return features ?? ({} as Features); // an empty set moves nothing
}
