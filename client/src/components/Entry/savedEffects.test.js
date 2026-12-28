import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { turnObject } from '../GlassObject/stage.ts';
import { showSaved } from './savedEffects.ts';

vi.mock('../GlassObject/stage.ts', () => ({ turnObject: vi.fn() }));

// jsdom draws nothing: an animation is over at once, and every element says where it stands
const animate = vi.fn(() => ({ finished: Promise.resolve() }));
const placed = (element, left, top) => {
  element.getBoundingClientRect = () => ({ left, top, width: 100, height: 40, bottom: top + 40, right: left + 100 });
};
const skies = () => document.querySelectorAll('body > [aria-hidden]');
const button = () => document.querySelector('button');
let calm;

beforeEach(() => {
  calm = false;
  document.body.innerHTML = '<button>Save</button><p data-number>8,000,000</p><article data-goal="trip"></article>';
  placed(button(), 200, 700);
  placed(document.querySelector('p'), 20, 100);
  placed(document.querySelector('article'), 20, 400);
  vi.stubGlobal('matchMedia', () => ({ matches: calm }));
  Element.prototype.animate = animate;
  HTMLElement.prototype.showPopover = vi.fn();
});
afterEach(() => {
  delete Element.prototype.animate;
  delete HTMLElement.prototype.showPopover;
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const whereTheCoinLands = () => animate.mock.calls[0][0].at(-1).transform;

it('a coin flies from the button to the number of the page, and the glass thing turns', async () => {
  const letLeavesFall = showSaved(button());
  expect(turnObject).toHaveBeenCalledOnce();
  expect(skies()).toHaveLength(1);
  expect(skies()[0]).toHaveAttribute('aria-hidden', 'true');
  expect(animate.mock.calls[0][0][0].transform).toBe('translateX(228px)');
  expect(whereTheCoinLands()).toBe('translateX(48px)');

  await letLeavesFall();
  expect(animate).toHaveBeenCalledTimes(2 + 26);
  expect(skies()).toHaveLength(0);
});

it('money for a goal flies to its card, or to the number where the goal is not on the page', () => {
  showSaved(button(), 'trip');
  expect(animate.mock.calls[1][0].at(-1).transform).toContain('translateY(398px)');
  animate.mockClear();
  showSaved(button(), 'another');
  expect(animate.mock.calls[1][0].at(-1).transform).toContain('translateY(98px)');
});

it('a number that was scrolled away gets no coin', () => {
  placed(document.querySelector('p'), 20, -300);
  showSaved(button());
  expect(turnObject).toHaveBeenCalledOnce();
  expect(skies()).toHaveLength(0);
});

it('nothing moves for somebody who wants less motion, or without a button', async () => {
  await showSaved(null)();
  calm = true;
  await showSaved(button())();
  expect(turnObject).not.toHaveBeenCalled();
  expect(animate).not.toHaveBeenCalled();
  expect(skies()).toHaveLength(0);
});
