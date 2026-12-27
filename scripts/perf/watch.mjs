// Runs inside the page, before the app: remembers what a measurement needs to know afterwards.
export function watchPage() {
  // A half transparent text is not there yet for the person who waits for it
  const SEEN_FROM = 0.5;
  const PATIENCE_MS = 20000;
  const watch = { pressed: 0, shift: 0, longTasks: [], gaps: [] };
  window.perfWatch = watch;

  for (const type of ['click', 'keydown']) {
    window.addEventListener(type, (event) => { watch.pressed = event.timeStamp; }, true);
  }
  new PerformanceObserver((list) => {
    for (const { hadRecentInput, value } of list.getEntries()) if (!hadRecentInput) watch.shift += value;
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((list) => {
    for (const { duration } of list.getEntries()) watch.longTasks.push(Math.round(duration));
  }).observe({ type: 'longtask', buffered: true });

  function isSeen(element) {
    let opacity = 1;
    for (let parent = element; parent; parent = parent.parentElement) opacity *= getComputedStyle(parent).opacity;
    return opacity >= SEEN_FROM && element.getClientRects().length > 0;
  }

  function hasText(root, text) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      if (walker.currentNode.data.includes(text) && isSeen(walker.currentNode.parentElement)) return true;
    }
    return false;
  }

  // Resolves with the time of the first drawn frame in which `text` (or anything) can be seen inside `selector`
  watch.until = (selector, text) =>
    new Promise((resolve, reject) => {
      const givenUp = performance.now() + PATIENCE_MS;
      function look() {
        const there = [...document.querySelectorAll(selector)].some((root) => (text ? hasText(root, text) : isSeen(root)));
        if (performance.now() > givenUp) return reject(new Error(`"${text}" never showed in "${selector}" of ${window.location.href}`));
        if (!there) return requestAnimationFrame(look);
        // A message is handled after the frame is drawn
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = () => resolve(performance.now());
        port2.postMessage('');
      }
      look();
    });

  // The time between two frames, until stop() is called
  watch.countFrames = () => {
    let last = performance.now();
    let counting = true;
    watch.gaps = [];
    requestAnimationFrame(function next(now) {
      watch.gaps.push(now - last);
      last = now;
      if (counting) requestAnimationFrame(next);
    });
    return () => { counting = false; };
  };
}
