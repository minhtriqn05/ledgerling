// How sharp the canvas is drawn. It starts with what a common graphics chip can do in a frame, and goes down in steps when the frames
// really are slow. Going down does not help on a screen that only shows 30 frames a second (a phone that saves power): then the
// sharp picture comes back and stays. When the lowest step is still slow, the film gives up and the page shows its pictures.
const MOST_PIXELS = 1.75e6;
const SLOW_FRAME = 22;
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

  // Returns 'changed' when the canvas needs another size, 'give up' when this device cannot do it, else nothing
  function frameTook(ms: number) {
    // More than 99 ms was a pause (another tab, a page that loads), not a frame
    if (settled || ms <= 0 || ms > 99) return undefined;
    average = average * 0.94 + ms * 0.06;
    frames += 1;
    if (frames < FRAMES_TO_JUDGE) return undefined;

    if (step === 2 && average > slowAtFirst * 0.86 && average < HOPELESS_FRAME) {
      scale = 1;
      settled = true;
      return 'changed';
    }
    if (average <= SLOW_FRAME) {
      frames = 0;
      return undefined;
    }
    if (step === STEPS) return average > HOPELESS_FRAME ? 'give up' : undefined;
    if (step === 0) slowAtFirst = average;
    step += 1;
    scale *= 0.8;
    frames = 0;
    return 'changed';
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
