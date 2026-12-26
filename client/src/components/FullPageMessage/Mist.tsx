import { useEffect, useRef, type RefObject } from 'react';
import { cssVar } from '../../utils/cssVar.ts';
import styles from './Mist.module.css';

// The canvas has one pixel for every 6 of the screen: mist has no edges, and stretching it makes it soft for nothing
const GRAIN = 6;
const WIPE = 90 / GRAIN;
// Where the mist is thicker, as parts of the width and the height: always the same places, so it needs no chance
const CLOUDS = [[0.1, 0.25, 0.5], [0.45, 0.12, 0.6], [0.8, 0.3, 0.5], [0.25, 0.55, 0.6], [0.65, 0.6, 0.7], [0.95, 0.75, 0.5]] as const;

function fill(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const { width, height } = canvas;
  context.fillStyle = cssVar('--scene-mist');
  context.globalAlpha = 0.82;
  context.fillRect(0, 0, width, height);
  for (const [x, y, size] of CLOUDS) {
    const radius = (size * width) / 2;
    const cloud = context.createRadialGradient(x * width, y * height, 0, x * width, y * height, radius);
    cloud.addColorStop(0, cssVar('--scene-mist'));
    cloud.addColorStop(1, 'transparent');
    context.globalAlpha = 0.6;
    context.fillStyle = cloud;
    context.fillRect(0, 0, width, height);
  }
}

function wipe(canvas: HTMLCanvasElement, x: number, y: number) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const hole = context.createRadialGradient(x, y, 0, x, y, WIPE);
  hole.addColorStop(0, 'black');
  hole.addColorStop(1, 'transparent');
  context.globalAlpha = 0.5;
  context.globalCompositeOperation = 'destination-out';
  context.fillStyle = hole;
  context.fillRect(x - WIPE, y - WIPE, WIPE * 2, WIPE * 2);
  context.globalCompositeOperation = 'source-over';
}

// Morning mist over the page it stands in (over), which the mouse or a finger wipes away. It is only a picture: whatever has to
// be read or pressed stands in front of it. Nothing moves by itself, so an open page costs nothing.
export default function Mist({ over }: { over: RefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const [canvas, page] = [ref.current, over.current];
    if (!canvas || !page) return undefined;

    // Another size of the window (a phone that is turned) has fresh mist
    function spread() {
      canvas!.width = Math.ceil(page!.clientWidth / GRAIN);
      canvas!.height = Math.ceil(page!.clientHeight / GRAIN);
      fill(canvas!);
    }
    function follow(event: PointerEvent) {
      const { left, top } = page!.getBoundingClientRect();
      wipe(canvas!, (event.clientX - left) / GRAIN, (event.clientY - top) / GRAIN);
    }
    spread();
    window.addEventListener('resize', spread);
    page.addEventListener('pointermove', follow);
    page.addEventListener('pointerdown', follow);
    return () => {
      window.removeEventListener('resize', spread);
      page.removeEventListener('pointermove', follow);
      page.removeEventListener('pointerdown', follow);
    };
  }, [over]);

  return <canvas ref={ref} className={styles.mist} aria-hidden="true" />;
}
