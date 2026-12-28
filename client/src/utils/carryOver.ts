import { within } from './within.ts';

const NAME = 'carried';

// How long a picture of the old page may stay while the next one is on its way
export const LONGEST_WAIT_MS = 400;
// A long list takes a slow phone a while to draw. The old page would stand there just as long without the picture.
const LONGEST_DRAWING_MS = 1000;

// A page is drawn a moment after its address: React asks for its code first, also when that is there already. This waits until
// another element than `old` with other words is found, so that the new title gets the name and not the one that is leaving, nor a
// second one with its words: the page that is leaving can be drawn anew in between, when its numbers have come.
export function untilReplaced(selector: string, old: Element | null) {
  const words = old?.textContent;
  let stop = () => {};
  const replaced = new Promise<void>((resolve) => {
    const check = () => {
      const now = document.querySelector(selector);
      if (now && now !== old && now.textContent !== words) resolve();
    };
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true });
    stop = () => observer.disconnect();
    check();
  });
  return within(LONGEST_DRAWING_MS, replaced).finally(() => stop());
}

const nameIt = (element: Element | null | undefined, name: string) => {
  if (element instanceof HTMLElement) element.style.viewTransitionName = name;
};

// What somebody has pressed goes to its place in what opens: the amount of a row to the details, the title of a card to the top
// of its page. The rest is there at once (styles/modes.css). change: opens it, and is finished, or a promise, when it is on screen.
// Without `from` (the keyboard), with less motion, or in a browser that cannot do it, it simply opens: change(false).
export function carryOver(from: Element | null | undefined, target: string, change: (carried: boolean) => unknown) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!from || calm || !document.startViewTransition) {
    change(false);
    return;
  }
  const root = document.documentElement;
  let arrived: Element | null = null;
  nameIt(from, NAME);
  root.dataset.carrying = '';
  const transition = document.startViewTransition(async () => {
    await change(true);
    // One element at a time may have the name
    nameIt(from, '');
    arrived = document.querySelector(target);
    nameIt(arrived, NAME);
  });
  // Another press skips this one: that is nothing wrong
  transition.ready.catch(() => {});
  transition.finished.finally(() => {
    nameIt(from, '');
    nameIt(arrived, '');
    delete root.dataset.carrying;
  });
}
