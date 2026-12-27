import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { queryClient } from '../../data/queryClient.ts';
import SrOnly from '../SrOnly/SrOnly.tsx';
import styles from './PullToRefresh.module.css';

const FAR_ENOUGH = 72;
const START = 8;

// How far the coin comes for a finger that has moved `far`: it follows more and more slowly, so it never leaves the top
const comes = (far: number) => 110 * (1 - Math.exp(-far / 130));

// A page of the installed app has no reload button, so pulling it down at its top asks for everything on it again. In a tab the
// browser does that itself. The coin follows the finger and turns with it; past the point it needs, letting go refreshes.
export default function PullToRefresh() {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!window.matchMedia?.('(display-mode: standalone)').matches) return undefined;
    let start: { x: number; y: number } | null = null;
    let pulled = 0;
    const place = (y: number) => ref.current?.style.setProperty('--pulled', String(Math.round(y)));

    function begin(event: TouchEvent) {
      const [touch] = event.touches;
      const free = window.scrollY <= 0 && event.touches.length === 1 && !(event.target as Element).closest('dialog, [popover], [role="slider"]');
      start = touch && free ? { x: touch.clientX, y: touch.clientY } : null;
      pulled = 0;
    }
    function move(event: TouchEvent) {
      const [touch] = event.touches;
      if (!start || !touch) return;
      const down = touch.clientY - start.y;
      // Sideways is for the rows of a list, and up scrolls the page
      if (pulled === 0 && (down < START || Math.abs(touch.clientX - start.x) > down)) {
        if (down < -START || Math.abs(touch.clientX - start.x) > START) start = null;
        return;
      }
      pulled = comes(down);
      place(pulled);
    }
    async function end() {
      const enough = start !== null && pulled >= FAR_ENOUGH;
      start = null;
      pulled = 0;
      if (!enough) return place(0);
      setAsking(true);
      navigator.vibrate?.(10);
      await queryClient.refetchQueries({ type: 'active' });
      setAsking(false);
      place(0);
    }

    document.addEventListener('touchstart', begin, { passive: true });
    document.addEventListener('touchmove', move, { passive: true });
    document.addEventListener('touchend', end);
    document.addEventListener('touchcancel', end);
    return () => {
      document.removeEventListener('touchstart', begin);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', end);
      document.removeEventListener('touchcancel', end);
    };
  }, []);

  return (
    <div ref={ref} className={styles.pull} data-asking={asking || undefined}>
      <span className={styles.coin} aria-hidden="true" />
      <SrOnly role="status">{asking && t('common.refreshing')}</SrOnly>
    </div>
  );
}
