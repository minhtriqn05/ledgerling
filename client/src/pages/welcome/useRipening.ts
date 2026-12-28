import { useEffect, type RefObject } from 'react';
import { bandsIn } from './fieldShapes.ts';
import { clamp, ease } from './film/timeline.ts';
import { makeRuler } from './ruler.ts';

// Draws the bands of the scene as far as it has been scrolled (fieldShapes.ts). The outlines go straight to the elements: React
// would draw the whole scene again for every frame. --scrolled lets the CSS fade the rest: the picture out, the axis in.
// What depends on the size of the window is worked out once for each size, so a frame of the scroll only mixes it.
export function useRipening(scene: RefObject<HTMLElement | null>, drawing: RefObject<SVGSVGElement | null>) {
  useEffect(() => {
    const [section, svg] = [scene.current!, drawing.current!];
    const paths = [...svg.children];
    const leaving = new AbortController();
    const ruler = makeRuler({ section, svg }, leaving.signal, () => {
      outlines = outlinesNow();
      drawn = -1;
      drawSoon();
    });
    const outlinesNow = () => bandsIn({ ...ruler.places.svg, window: ruler.window.width });
    let outlines = outlinesNow();
    let frame = 0;
    let drawn = -1;

    function draw() {
      frame = 0;
      const { top, height } = ruler.places.section;
      const passed = window.scrollY - top;
      const near = passed > -ruler.window.height && passed < height;
      if (!near && drawn >= 0) return;
      const way = height - ruler.window.height;
      // A scene that is as high as the window has nothing to scroll: the chart is there at once
      const scrolled = way > 1 ? clamp(passed / way) : 1;
      if (scrolled === drawn) return;
      drawn = scrolled;
      const at = clamp((scrolled - 0.16) / 0.52);
      section.style.setProperty('--scrolled', scrolled.toFixed(3));
      svg.style.setProperty('--ripe', ease(0.15, 0.9, at).toFixed(3));
      outlines(at).forEach((outline, band) => paths[band]?.setAttribute('d', outline));
    }
    function drawSoon() {
      if (!frame) frame = requestAnimationFrame(draw);
    }

    draw();
    window.addEventListener('scroll', drawSoon, { passive: true, signal: leaving.signal });
    return () => {
      leaving.abort();
      cancelAnimationFrame(frame);
    };
  }, [scene, drawing]);
}
