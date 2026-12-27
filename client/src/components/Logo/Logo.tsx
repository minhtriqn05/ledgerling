import { useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { usePauseOffscreen } from '../../hooks/usePauseOffscreen.ts';
import Burst from './Burst.tsx';
import Coin from './Coin.tsx';
import styles from './Logo.module.css';

const WORDMARK_WIDTH = 120.1;
const WORDMARK_PATH =
  'M1.5 3V22H10M14.2 16H26.2A6 6 0 1 0 24.5 20.2M29.4 16a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M41.4 3V22M44.6 16a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M56.6 10V23.5A6 6 0 0 1 46 27M59.8 16H71.8A6 6 0 1 0 70.1 20.2M75 10V22M75 15.5C75 12 77.6 10 81.2 10.2M83.8 3V22M88.6 10V22M88.6 4.6v.01M93.4 10V22M93.4 15.5A5 5 0 0 1 103.4 15.5V22M106.6 16a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M118.6 10V23.5A6 6 0 0 1 108 27';

function Wordmark({ height }: { height: number }) {
  return (
    <svg className={styles.word} viewBox={`0 0 ${WORDMARK_WIDTH} 32`} height={height} width={(height * WORDMARK_WIDTH) / 32} aria-hidden="true">
      <path d={WORDMARK_PATH} fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

interface LogoProps {
  size?: number;
  showName?: boolean;
  turning?: boolean;
}

// The Ledgerling logo: an old Vietnamese coin, round outside and square inside, made of four glass L, plus the name
// drawn as plain strokes, so no font is involved. Design notes: docs/brand/README.md. The word takes the CSS `color` of its parent.
// The mouse opens it into its four L and spins it; a press tosses it (Logo.module.css).
// size: the height of the mark in px. showName: false gives the mark alone.
// turning: it also turns slowly by itself, on the public pages. Inside the app nothing moves without a reason. Out of the
// window it stands still, so the GPU does not draw it for nobody (usePauseOffscreen).
export default function Logo({ size = 32, showName = true, turning = false }: LogoProps) {
  const reduced = useReducedMotion();
  const [tossing, setTossing] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  usePauseOffscreen(ref, turning);

  return (
    <span
      ref={ref}
      className={styles.logo}
      data-turning={turning || undefined}
      role="img"
      aria-label="Ledgerling"
      style={{ '--logo-size': `${size}px` }}
      onPointerDown={() => {
        if (!reduced) setTossing(true);
      }}
    >
      <span className={styles.mark} data-tossing={tossing || undefined}>
        <span className={styles.halo} />

        {/* Each group moves in its own way, and the moves add up: the toss, the flip and tilt of the mouse, the slow turn, the fast turn */}
        <span
          className={styles.toss}
          data-testid="logo-coin"
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setTossing(false);
          }}
        >
          <span className={styles.tilt}>
            <span className={styles.drift}>
              <span className={styles.cruise}>
                <Coin />
              </span>
            </span>
          </span>
        </span>
        {tossing && <Burst />}
      </span>

      {showName && <Wordmark height={size * 0.82} />}
    </span>
  );
}
