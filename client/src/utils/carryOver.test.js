import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { carryOver, untilReplaced } from './carryOver.ts';

const named = () => [...document.querySelectorAll('*')].filter((element) => element.style.viewTransitionName).map(({ id }) => id);

let calm;

beforeEach(() => {
  calm = false;
  vi.spyOn(window, 'matchMedia').mockImplementation(() => ({ matches: calm }));
  document.body.innerHTML = '<b id="row">35.000đ</b><b id="details">35.000đ</b>';
});

afterEach(() => {
  vi.restoreAllMocks();
  delete document.startViewTransition;
  document.body.innerHTML = '';
});

// Takes the two pictures like a browser does, and says which element had the name in each
function browserWithTransitions() {
  const pictures = [];
  let finish;
  document.startViewTransition = (update) => {
    pictures.push(named());
    const ready = update().then(() => {
      pictures.push(named());
    });
    return { ready, finished: new Promise((resolve) => { finish = resolve; }) };
  };
  return { pictures, finish: () => finish() };
}

describe('untilReplaced', () => {
  it('waits for another element, not for the one that is leaving', async () => {
    const old = document.getElementById('row');
    const done = vi.fn();
    const waiting = untilReplaced('#row', old).then(done);
    old.textContent = 'still the old one';
    await Promise.resolve();
    expect(done).not.toHaveBeenCalled();

    // Drawn anew, but still the page that is leaving
    old.outerHTML = '<b id="row">still the old one</b>';
    await Promise.resolve();
    expect(done).not.toHaveBeenCalled();

    document.getElementById('row').outerHTML = '<b id="row">new</b>';
    await waiting;
    expect(done).toHaveBeenCalledOnce();
  });

  it('does not wait for ever', async () => {
    vi.useFakeTimers();
    const waiting = untilReplaced('#row', document.getElementById('row'));
    await vi.advanceTimersByTimeAsync(1000);
    await expect(waiting).resolves.toBeUndefined();
    vi.useRealTimers();
  });
});

describe('carryOver', () => {
  it('names what was pressed in the first picture and its place in the second, never both', async () => {
    const browser = browserWithTransitions();
    const open = vi.fn();

    carryOver(document.getElementById('row'), '#details', open);
    await vi.waitFor(() => expect(browser.pictures).toEqual([['row'], ['details']]));
    expect(open).toHaveBeenCalledOnce();

    browser.finish();
    await vi.waitFor(() => expect(named()).toEqual([]));
    expect(document.documentElement).not.toHaveAttribute('data-carrying');
  });

  it('waits for a page that needs a moment', async () => {
    const browser = browserWithTransitions();
    document.getElementById('details').remove();

    carryOver(document.getElementById('row'), '#title', async () => {
      await Promise.resolve();
      document.body.innerHTML = '<h1 id="title">Wallets</h1>';
    });

    await vi.waitFor(() => expect(browser.pictures).toEqual([['row'], ['title']]));
  });

  it('simply opens for the keyboard, with less motion, and in a browser without transitions', () => {
    const open = vi.fn();
    carryOver(document.getElementById('row'), '#details', open);
    expect(open).toHaveBeenCalledTimes(1);

    document.startViewTransition = vi.fn();
    carryOver(null, '#details', open);
    calm = true;
    carryOver(document.getElementById('row'), '#details', open);

    expect(open).toHaveBeenCalledTimes(3);
    expect(document.startViewTransition).not.toHaveBeenCalled();
    expect(named()).toEqual([]);
  });
});
