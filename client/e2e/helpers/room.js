// How far the page scrolls sideways, in pixels
export const sideways = (page) => page.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth);

// Words somebody has to read whole. A line that ends in "..." on purpose is not one of them. A small button is larger for a finger
// than it looks (an empty ::after): only its words count, not that. What only a screen reader says is one pixel wide.
// The number below a column of a chart (data-key) stands in the middle of it and may be wider than the column.
export const cutWords = (page) =>
  page.evaluate(() => {
    function wordsLeave(element) {
      const frame = element.getBoundingClientRect();
      const words = document.createTreeWalker(element, window.NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      while (words.nextNode()) {
        if (!words.currentNode.textContent.trim()) continue;
        range.selectNodeContents(words.currentNode);
        if ([...range.getClientRects()].some(({ left, right }) => left < frame.left - 1 || right > frame.right + 1)) return true;
      }
      return false;
    }
    return [...document.querySelectorAll('button:not([data-key]), h1, h2, h3, th, label, [role="tab"]')]
      .filter((element) => element.checkVisibility({ visibilityProperty: true }) && element.textContent.trim())
      .filter((element) => getComputedStyle(element).textOverflow !== 'ellipsis' && getComputedStyle(element).display !== 'inline')
      .filter((element) => element.clientWidth > 1 && element.scrollWidth > element.clientWidth + 1 && wordsLeave(element))
      .map((element) => `${element.tagName} "${element.textContent.trim().slice(0, 60)}" ${element.scrollWidth} > ${element.clientWidth}`);
  });
