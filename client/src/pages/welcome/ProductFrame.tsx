import { useRef } from 'react';
import { useReducedMotion, useScroll, useTransform } from 'motion/react';
import * as m from 'motion/react-m';
import { SHOT_SIZE, shotOf } from './shots.ts';
import styles from './ProductFrame.module.css';

// The picture of the app under the headline. It lies back a little and stands up while the page scrolls.
export default function ProductFrame() {
  const frameRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: frameRef, offset: ['start end', 'start 35%'] });
  const rotateX = useTransform(scrollYProgress, [0, 1], [16, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.95, 1]);

  return (
    <div className={styles.frameStage} ref={frameRef}>
      <m.div className={styles.frame} style={reduced ? undefined : { rotateX, scale }}>
        <span className={styles.frameBar} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        {/* The same picture has its description in "See it in action" below */}
        <img src={shotOf('dashboard')} alt="" width={SHOT_SIZE.width} height={SHOT_SIZE.height} decoding="async" fetchPriority="high" />
      </m.div>
    </div>
  );
}
