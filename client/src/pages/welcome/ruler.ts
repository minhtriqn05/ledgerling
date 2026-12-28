export interface Place {
  top: number; // from the top of the document, so scrolling does not change it
  left: number;
  width: number;
  height: number;
}

// Where parts of the page stand, and how high the window is. Measured once, and again when something changed its size: asking in
// every frame would make the browser work out the page in the middle of a scroll. onChange: after every measuring but the first.
export function makeRuler<Name extends string>(parts: Record<Name, Element>, signal: AbortSignal, onChange?: () => void) {
  const ruler = { places: {} as Record<Name, Place>, window: { width: 0, height: 0 } };

  function measure() {
    ruler.window = { width: window.innerWidth, height: window.innerHeight };
    for (const name of Object.keys(parts) as Name[]) {
      const { top, left, width, height } = parts[name].getBoundingClientRect();
      ruler.places[name] = { top: top + window.scrollY, left, width, height };
    }
  }
  function measureAgain() {
    measure();
    onChange?.();
  }

  measure();
  window.addEventListener('resize', measureAgain, { passive: true, signal });
  if (window.ResizeObserver) {
    const observer = new ResizeObserver(measureAgain);
    // The body too: what grows above a part moves it without changing its size
    for (const part of [document.body, ...Object.values<Element>(parts)]) observer.observe(part);
    signal.addEventListener('abort', () => observer.disconnect());
  }
  return ruler;
}
