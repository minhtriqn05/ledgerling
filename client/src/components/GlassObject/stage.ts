import type { Coin } from './coin.ts';

const HOP: Keyframe[] = [
  { transform: 'none' },
  { transform: 'translateY(-9%) rotate(-7deg) scale(1.05)', offset: 0.32, easing: 'ease-out' },
  { transform: 'translateY(2%) rotate(3deg) scale(0.985)', offset: 0.68 },
  { transform: 'none' },
];

interface Standing {
  turn: () => void;
}
let standing: Standing | null = null;

// The thing of the open page turns once: something was saved
export const turnObject = () => standing?.turn();

// Makes the thing of a page move: a press, the mouse, and for the coin the live drawing
export function stand(frame: HTMLElement) {
  let coin: Coin | null = null;
  let gone = false;
  let asked = 0;
  const glass = frame.querySelector<HTMLElement>('[data-glass]')!;

  function turn() {
    if (coin?.canvas.isConnected) coin.spin(1);
    else glass.animate?.(HOP, { duration: 900, easing: 'ease-in-out' });
  }

  function onPress(event: PointerEvent) {
    if (event.target !== coin?.canvas) turn();
  }

  // Only near the top of the page, where the thing is to be seen
  function onMouse(event: PointerEvent) {
    if (asked || event.pointerType !== 'mouse' || window.scrollY > 500) return;
    asked = requestAnimationFrame(() => {
      asked = 0;
      const x = event.clientX / window.innerWidth - 0.5;
      const y = event.clientY / window.innerHeight - 0.5;
      if (coin?.canvas.isConnected) coin.lean(x, y);
      else glass.style.translate = `${x * -16}px ${y * -12}px`;
    });
  }

  const me: Standing = { turn };
  standing = me;
  frame.addEventListener('pointerdown', onPress);
  window.addEventListener('pointermove', onMouse, { passive: true });

  return {
    async comeAlive() {
      const { getCoin } = await import('./coin.ts');
      const made = await getCoin();
      if (gone || !made) return;
      coin = made;
      made.putInto(frame);
      frame.dataset.live = '';
      made.spin(1);
      made.canvas.addEventListener('webglcontextlost', () => delete frame.dataset.live, { once: true });
    },
    leave() {
      gone = true;
      if (standing === me) standing = null;
      cancelAnimationFrame(asked);
      frame.removeEventListener('pointerdown', onPress);
      window.removeEventListener('pointermove', onMouse);
    },
  };
}
