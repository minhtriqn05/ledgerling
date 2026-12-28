import { useEffect, useRef } from 'react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { useMediaQuery } from '../../hooks/useMediaQuery.ts';
import { isNightScene, type GoalScene } from '../../utils/goalScenes.ts';
import styles from './FundScene.module.css';
import { showGrowth } from './growth.ts';
import { HEIGHT, WIDTH } from './mixture.ts';
import { fundPicture } from './pictures.ts';

const SLOW = 1.7;

// A landscape from its first day to the day the target is reached, while somebody chooses one for a goal. round: another number plays
// it again. Until its pictures are there the small one stands in their place.
export default function ScenePreview({ scene, round }: { scene: GoalScene; round: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === 'dark' && !isNightScene(scene);

  useEffect(() => showGrowth(ref.current!, { scene, from: 0, to: 1, dark, still, slow: SLOW }, () => undefined), [scene, round, dark, still]);

  return (
    <canvas
      ref={ref}
      className={styles.scene}
      data-ready=""
      style={{ backgroundImage: `url(${fundPicture(scene, 'small')})` }}
      width={WIDTH}
      height={HEIGHT}
      aria-hidden="true"
    />
  );
}
