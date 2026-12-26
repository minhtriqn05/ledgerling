import { useEffect, type RefObject } from 'react';
import { bandPath } from './fieldShapes.ts';
import { clamp, ease } from './film/timeline.ts';

// Draws the bands of the scene as far as it has been scrolled (fieldShapes.ts). The outlines go straight to the elements: React
// would draw the whole scene again for every frame. --scrolled lets the CSS fade the rest: the picture out, the axis in.
export function useRipening(scene: RefObject<HTMLElement | null>, drawing: RefObject<SVGSVGElement | null>) {
  useEffect(() => {
    const [section, svg] = [scene.current!, drawing.current!];
    let frame = 0;
    let drawn = '';

    function draw() {
      frame = 0;
      const { top, bottom, height } = section.getBoundingClientRect();
      const near = top < window.innerHeight && bottom > 0;
      if (!near && drawn) return;
      const way = height - window.innerHeight;
      // A scene that is as high as the window has nothing to scroll: the chart is there at once
      const scrolled = way > 1 ? clamp(-top / way) : 1;
      const box = svg.getBoundingClientRect();
      const state = [scrolled, box.width, box.height, box.left].join();
      if (state === drawn) return;
      drawn = state;
      const at = clamp((scrolled - 0.16) / 0.52);
      const room = { width: box.width, height: box.height, left: box.left, window: window.innerWidth };
      section.style.setProperty('--scrolled', scrolled.toFixed(3));
      svg.style.setProperty('--ripe', ease(0.15, 0.9, at).toFixed(3));
      [...svg.children].forEach((path, band) => path.setAttribute('d', bandPath(band, at, room)));
    }
    const drawSoon = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    draw();
    const leaving = new AbortController();
    window.addEventListener('scroll', drawSoon, { passive: true, signal: leaving.signal });
    window.addEventListener('resize', drawSoon, { passive: true, signal: leaving.signal });
    return () => {
      leaving.abort();
      cancelAnimationFrame(frame);
    };
  }, [scene, drawing]);
}
