import { useRef } from 'react';
import { usePauseOffscreen } from '../../hooks/usePauseOffscreen.ts';
import styles from './Aurora.module.css';

// The soft light behind a hero: two round lights (emerald and ice) on a dark base, with a fine grain on top. The public
// pages have a third, warm one near the bottom; under the numbers of the app it only made the dark look brown. Decoration only. It fills its nearest positioned parent and takes the parent's rounded corners.
// drifting: the lights move slowly, on the public pages. Inside the app nothing moves without a reason.
// With prefers-reduced-motion they stand still (global.css), and paper never shows them.
// Out of the window (scrolled away) they wait, so the GPU does not draw them for nobody (usePauseOffscreen).
export default function Aurora({ drifting = false, className = '' }: { drifting?: boolean; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  usePauseOffscreen(ref, drifting);

  return (
    <span ref={ref} className={`${styles.aurora} ${drifting ? styles.drifting : ''} ${className}`} aria-hidden="true">
      {[styles.emerald, styles.ice, ...(drifting ? [styles.warm] : [])].map((light) => (
        <span key={light} className={`${styles.blob} ${light}`}>
          <span className="glow" />
        </span>
      ))}
    </span>
  );
}
