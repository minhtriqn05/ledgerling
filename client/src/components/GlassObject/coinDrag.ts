interface Drag {
  onHold: () => void;
  onPull: (share: number) => void; // share of the width of the coin
  onLetGo: (speed: number | null) => void; // null: it was only pressed
}

const PRESS = 6; // pixels: less is a press and no pull
const KEPT = 5;
const STILL_AFTER_MS = 80;

// A finger or the mouse that pulls the coin sideways. Pulling up and down scrolls the page as everywhere (touch-action).
export function followFinger(canvas: HTMLCanvasElement, { onHold, onPull, onLetGo }: Drag) {
  let at = 0;
  let far = 0;
  let held = false;
  let trail: [time: number, x: number][] = [];

  canvas.addEventListener('pointerdown', (event) => {
    at = event.clientX;
    far = 0;
    held = true;
    trail = [[event.timeStamp, at]];
    canvas.setPointerCapture(event.pointerId);
    onHold();
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!held) return;
    const moved = event.clientX - at;
    at = event.clientX;
    far += Math.abs(moved);
    trail = [...trail, [event.timeStamp, at] as [number, number]].slice(-KEPT);
    onPull(moved / canvas.clientWidth);
  });

  function letGo(event: PointerEvent) {
    if (!held) return;
    held = false;
    if (far < PRESS) return onLetGo(event.type === 'pointerup' ? null : 0);
    const [first, last] = [trail[0]!, trail.at(-1)!];
    const stillMoving = last[0] > first[0] && event.timeStamp - last[0] < STILL_AFTER_MS;
    onLetGo(stillMoving ? (-(last[1] - first[1]) / (last[0] - first[0]) / canvas.clientWidth) * 3000 : 0);
  }
  canvas.addEventListener('pointerup', letGo);
  canvas.addEventListener('pointercancel', letGo);
}
