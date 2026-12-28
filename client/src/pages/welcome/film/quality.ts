// How sharp the canvas is drawn. It starts with what a common graphics chip can do in a frame, and goes down in steps when the device
// does not reach 60 frames a second. The size only changes while nobody scrolls: a new one costs a frame, and in the middle of a
// movement the eye would see both. Going down does not help on a screen that only shows 30 frames a second (a phone that saves power): then the
// sharp picture comes back and stays. When the lowest step is still slow, the film gives up and the page shows its pictures.
const MOST_PIXELS = 1.75e6;
const SLOW_FRAME = 19; // 60 frames a second are 16.7 each, and one in seven may be missed
const HOPELESS_FRAME = 45;
const FRAMES_TO_JUDGE = 70;
const STEPS = 4;

export function makeQuality() {
  let scale = 1;
  let step = 0;
  let average = 16;
  let frames = 0;
  let slowAtFirst = 0;
  let settled = false;

  function judge() {
    if (average <= SLOW_FRAME) return undefined;
    if (step === 2 && average > slowAtFirst * 0.86 && average < HOPELESS_FRAME) {
      scale = 1;
      settled = true;
      return 'changed';
    }
    if (step === STEPS) return average > HOPELESS_FRAME ? 'give up' : undefined;
    if (step === 0) slowAtFirst = average;
    step += 1;
    scale *= 0.8;
    return 'changed';
  }

  // Returns 'changed' when the canvas needs another size, 'give up' when this device cannot do it, else nothing
  function frameTook(ms: number, isScrolling = false) {
    // More than 99 ms was a pause (another tab, a page that loads), not a frame
    if (settled || ms <= 0 || ms > 99) return undefined;
    average = average * 0.94 + ms * 0.06;
    frames += 1;
    if (frames < FRAMES_TO_JUDGE || isScrolling) return undefined;
    frames = 0;
    return judge();
  }

  return {
    frameTook,
    // The pixels of the canvas for a window of this size
    sizeFor(width: number, height: number, density = 1) {
      const sharpness = Math.min(density, 1.5, Math.sqrt(MOST_PIXELS / (width * height))) * scale;
      return [Math.round(width * sharpness), Math.round(height * sharpness)] as const;
    },
  };
}
