// The first screen is drawn without the code that moves things: <LazyMotion> in main.jsx asks for it right after. (Only the
// landing page waits for it, config/pages.js.)
// Until it is here, and for good when its download fails, every part simply appears and disappears (useStill.js).
let features = null;

export const getMotionFeatures = () => features;

export async function loadMotion() {
  try {
    features = (await import('./motionFeatures.js')).default;
  } catch {
    // Nothing to do: see above
  }
  return features ?? {};
}
