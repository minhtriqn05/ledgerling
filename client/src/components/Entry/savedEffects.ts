import { categoryPicture } from '../CategoryMark/pictures.ts';
import { turnObject } from '../GlassObject/stage.ts';
import styles from './savedEffects.module.css';

// What a saved entry looks like: a coin flies from the button to the number it changes, the glass thing of the page turns once, and a
// debt that is settled or a goal that is full lets leaves fall. Only the transform and the opacity move, for a second or two.

const COIN_PX = 44;
const FLIGHT: KeyframeAnimationOptions = { duration: 620, fill: 'forwards' };
const LEAVES = 26;

// Reading a text needs no coin, and a browser of a test has no animations
const isCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || !document.body.animate;

function openSky() {
  const sky = document.createElement('div');
  sky.className = styles.sky!;
  sky.setAttribute('aria-hidden', 'true');
  sky.popover = 'manual';
  document.body.append(sky);
  sky.showPopover();
  return sky;
}

// The number that leads the page, or the card of the goal the money goes into
function targetOf(goalId?: string) {
  const card = goalId && document.querySelector(`[data-goal="${CSS.escape(goalId)}"]`);
  return card || document.querySelector('[data-number]');
}

const middleOf = ({ left, top, width, height }: DOMRect) => ({ x: left + width / 2, y: top + height / 2 });

async function flyCoin(from: DOMRect, target: Element | null) {
  const to = target?.getBoundingClientRect();
  if (!to || to.bottom < 0 || to.top > window.innerHeight) return;
  const start = middleOf(from);
  const [x0, y0] = [start.x - COIN_PX / 2, start.y - COIN_PX / 2];
  // A long number begins at the left: the coin does not land in the empty space behind it
  const [x1, y1] = [to.left + Math.min(to.width / 2, 200) - COIN_PX / 2, middleOf(to).y - COIN_PX / 2];

  const sky = openSky();
  sky.innerHTML = `<div class="${styles.coin}"><img alt=""></div>`;
  const coin = sky.firstElementChild!;
  const picture = coin.firstElementChild as HTMLImageElement;
  picture.src = categoryPicture('circle-dollar-sign');
  coin.animate([{ transform: `translateX(${x0}px)` }, { transform: `translateX(${x1}px)` }], { ...FLIGHT, easing: 'cubic-bezier(.35, .1, .45, 1)' });
  const flight = picture.animate(
    [
      { transform: `translateY(${y0}px) scale(.5) rotate(0)`, opacity: 0 },
      { transform: `translateY(${y0 - 30}px) scale(1.1) rotate(-60deg)`, opacity: 1, offset: 0.14 },
      { transform: `translateY(${Math.min(y0, y1) - 46}px) scale(1.15) rotate(-210deg)`, opacity: 1, offset: 0.7, easing: 'ease-in' },
      { transform: `translateY(${y1}px) scale(.55) rotate(-360deg)`, opacity: 0.1 },
    ],
    { ...FLIGHT, easing: 'cubic-bezier(.2, .6, .3, 1)' }
  );
  await flight.finished.catch(() => {});
  sky.remove();
}

// Leaves fly up from the middle of something and fall down
async function letLeavesFall(target: Element | null) {
  if (!target) return;
  const { x, y } = middleOf(target.getBoundingClientRect());
  const sky = openSky();
  const falling = Array.from({ length: LEAVES }, () => {
    const leaf = document.createElement('i');
    leaf.className = styles.leaf!;
    leaf.style.left = `${x}px`;
    leaf.style.top = `${y}px`;
    sky.append(leaf);
    const angle = Math.PI * (1.12 + 0.76 * Math.random());
    const far = 90 + 150 * Math.random();
    const [dx, dy, turn] = [Math.cos(angle) * far, Math.sin(angle) * far, 540 * (Math.random() - 0.5)];
    return leaf.animate(
      [
        { transform: 'translate(0, 0) rotate(0) scale(.4)' },
        { transform: `translate(${dx}px, ${dy}px) rotate(${turn}deg)`, offset: 0.4, easing: 'cubic-bezier(.4, 0, .8, .6)' },
        { transform: `translate(${dx * 1.25}px, ${dy + 240}px) rotate(${turn * 2.4}deg)`, opacity: 0 },
      ],
      { duration: 1200 + 500 * Math.random(), easing: 'cubic-bezier(.1, .8, .3, 1)', fill: 'forwards' }
    ).finished;
  });
  await Promise.allSettled(falling);
  sky.remove();
}

// button: where the coin starts; the sheet with it is gone a moment later. goalId: money for this goal.
// Returns what lets the leaves fall as soon as the coin has landed.
export function showSaved(button: Element | null | undefined, goalId?: string) {
  if (!button || isCalm()) return async () => {};
  turnObject();
  const landed = flyCoin(button.getBoundingClientRect(), targetOf(goalId));
  return () => landed.then(() => letLeavesFall(targetOf(goalId)));
}
