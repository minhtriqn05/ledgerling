import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { useOnScreen } from '../../hooks/useOnScreen.ts';
import { isNightScene, type GoalScene } from '../../utils/goalScenes.ts';
import { useMediaQuery } from '../../hooks/useMediaQuery.ts';
import styles from './FundScene.module.css';
import { showGrowth } from './growth.ts';
import { HEIGHT, WIDTH } from './mixture.ts';

// A little before it can be seen
const NEAR = '160px 0px';

// How much of each goal has been seen, so that only what is new grows
const seenShares = new Map<string, number>();

interface FundSceneProps {
  scene: GoalScene;
  share: number;
  name: string;
}

// The landscape of a savings goal: it changes as far as money has been set aside. share: 0 to 1. name: what stands for this goal
// while the app is open. It fills the card it is in, and is only drawn when that card is near the window.
export default function FundScene({ scene, share, name }: FundSceneProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const near = useOnScreen(ref, NEAR);
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');
  const { resolvedTheme } = useTheme();
  const [ready, setReady] = useState(false);
  const dark = resolvedTheme === 'dark' && !isNightScene(scene);

  useEffect(() => {
    if (!near) return undefined;
    const key = `${name} ${scene}`;
    const from = seenShares.get(key) ?? 0;
    seenShares.set(key, share);
    return showGrowth(ref.current!, { scene, from, to: share, dark, still }, () => setReady(true));
  }, [near, scene, share, name, dark, still]);

  return <canvas ref={ref} className={styles.scene} data-ready={ready || undefined} width={WIDTH} height={HEIGHT} aria-hidden="true" />;
}
