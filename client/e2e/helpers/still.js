// Waits until the page holds still: every request has its answer, the fonts are there, its heading has faded in, no
// animation that ends is still running and nothing in the page changed for a moment. For a measurement or a picture that
// must not catch a movement, nor the empty moment before a page fades in.
const QUIET_FRAMES = 12;

export async function waitUntilStill(page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(async (quietFrames) => {
    await document.fonts.ready;
    let quiet = 0;
    const changes = new MutationObserver(() => {
      quiet = 0;
    });
    changes.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true });
    // An endless animation (a spinning logo) never ends, so it is not waited for. One that follows the scrolling stands still
    // as long as nobody scrolls.
    const ends = (animation) =>
      animation.timeline === document.timeline && animation.playState === 'running' && animation.effect?.getComputedTiming().endTime !== Infinity;
    const hidden = () => {
      const heading = document.querySelector('h1');
      return Boolean(heading?.checkVisibility()) && !heading.checkVisibility({ opacityProperty: true });
    };
    while (quiet < quietFrames) {
      await new Promise(requestAnimationFrame);
      quiet = hidden() || document.getAnimations().some(ends) ? 0 : quiet + 1;
    }
    changes.disconnect();
  }, QUIET_FRAMES);
}
