import { openCoinCanvas, type CoinCanvas } from './coinCanvas.ts';
import { followFinger } from './coinDrag.ts';
import { coinMotion } from './coinMotion.ts';

const LONGEST_FRAME = 0.034;
const SLOW_FRAME = 0.026;

export type Coin = ReturnType<typeof makeCoin>;

// A device that cannot keep up gets fewer points while the coin moves
function sharpness(fit: CoinCanvas['fit']) {
  let sharp = 1;
  let slowFrames = 0;
  let frames = 0;
  return {
    keepUp(seconds: number) {
      frames += 1;
      if (seconds > SLOW_FRAME) slowFrames += 1;
      if (slowFrames > 5 && sharp > 0.5) {
        sharp *= 0.75;
        slowFrames = 0;
        fit(sharp);
      }
      if (frames % 40 === 0) slowFrames = 0;
    },
    full() {
      sharp = 1;
      fit(sharp);
    },
  };
}

// The finger or the mouse turns it
function turnByHand(canvas: HTMLCanvasElement, motion: ReturnType<typeof coinMotion>, wake: () => void) {
  followFinger(canvas, {
    onHold: motion.hold,
    onPull(share) {
      motion.turned -= share * 3;
      wake();
    },
    onLetGo(speed) {
      motion.held = false;
      if (speed === null) motion.spin(1);
      else motion.throwOn(speed);
      wake();
    },
  });
}

// The glass coin of a page: it turns when it is pressed or pulled, rolls on when it is let go and always comes back to the same
// place. Standing still it draws nothing, so it costs no battery.
function makeCoin({ canvas, draw, fit }: CoinCanvas) {
  const motion = coinMotion();
  const points = sharpness(fit);
  let last = 0;
  let asked = 0;
  let shadow: HTMLElement | null = null;

  function show(fine: boolean) {
    draw(motion.turned, motion.tilted, fine);
    // The shadow gets narrow with the coin
    if (shadow) shadow.style.transform = `scaleX(${Math.max(0.16, motion.width()).toFixed(3)})`;
  }

  function rest() {
    motion.rest();
    points.full();
    show(true);
  }

  function frame(now: number) {
    asked = 0;
    if (!canvas.isConnected) return;
    const seconds = Math.min(LONGEST_FRAME, (now - last) / 1000 || 0.016);
    last = now;
    motion.swing(seconds);
    show(false);
    points.keepUp(seconds);
    if (motion.stillMoves()) asked = requestAnimationFrame(frame);
    else rest();
  }

  function wake() {
    if (asked) return;
    last = performance.now();
    asked = requestAnimationFrame(frame);
  }

  function spin(turns = 1) {
    motion.spin(turns);
    wake();
  }

  turnByHand(canvas, motion, wake);

  return {
    canvas,
    spin,
    // The coin looks after the mouse
    lean(x: number, y: number) {
      motion.lean(x, y);
      wake();
    },
    putInto(frameOfCoin: HTMLElement) {
      motion.lean(0, 0);
      frameOfCoin.append(canvas);
      shadow = frameOfCoin.querySelector('[data-shadow]');
      rest();
    },
  };
}

let coin: Promise<Coin | null> | undefined;

// There is one coin in the app, which moves from page to page: its program is translated once
export function getCoin() {
  coin ??= openCoinCanvas().then(
    (opened) => {
      const made = makeCoin(opened);
      // The system took the graphics card away: the picture comes back, and the next page tries again
      opened.canvas.addEventListener('webglcontextlost', () => {
        coin = undefined;
        opened.canvas.remove();
      });
      return made;
    },
    () => null
  );
  return coin;
}
