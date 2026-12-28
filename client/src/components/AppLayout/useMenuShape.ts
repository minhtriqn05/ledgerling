import { useEffect, useLayoutEffect, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';

const FLOATS_AFTER = 48; // pixels of scrolling
// The narrower of its two shapes, the floating one (Menu.module.css)
const roomOf = (width: number) => Math.min(1140, width - 28);

// The two things about the menu that CSS cannot know. They are attributes and not state: nothing is drawn again while the page scrolls.
// data-floating: the page has moved under it.
// data-tight: its words are too long for the window, as the German ones are. 1: the button to add something is only a plus.
//   2: the name of the app is gone too.
export function useMenuShape(ref: RefObject<HTMLElement | null>) {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage;

  useEffect(() => {
    let asked = 0;
    const look = () => {
      asked = 0;
      ref.current?.toggleAttribute('data-floating', window.scrollY > FLOATS_AFTER);
    };
    const onScroll = () => {
      if (!asked) asked = requestAnimationFrame(look);
    };
    look();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(asked);
    };
  }, [ref]);

  useLayoutEffect(() => {
    const menu = ref.current!;
    function measure() {
      const room = roomOf(window.innerWidth);
      menu.style.width = 'max-content';
      for (const step of ['0', '1', '2']) {
        menu.dataset.tight = step;
        if (menu.offsetWidth <= room) break;
      }
      menu.style.width = '';
    }
    measure();
    // The words are wider or narrower in their own font than in the one that stands in for it
    void document.fonts?.ready.then(measure);
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [ref, language]);
}
