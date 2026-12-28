import { useEffect, useRef } from 'react';
import { whenIdle } from '../../utils/whenIdle.ts';
import { objectPicture, shadowPicture, type ObjectName } from './objects.ts';
import { stand } from './stage.ts';
import styles from './GlassObject.module.css';

// The glass thing that says what a page is about, half in the scene and half behind the paper. It leans towards the mouse and hops
// when it is pressed. The coin is drawn live: it turns, and a finger can pull it round. It starts as a picture, and stays one
// where there is no WebGL or somebody asked for less motion.
export default function GlassObject({ name, className = '' }: { name: ObjectName; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const thing = stand(ref.current!);
    // The page itself comes first
    const stop = name === 'coin' ? whenIdle(() => void thing.comeAlive()) : undefined;
    return () => {
      stop?.();
      thing.leave();
    };
  }, [name]);

  return (
    <div ref={ref} className={`${styles.object} ${className}`} data-object={name} aria-hidden="true">
      <div className={styles.shadow} style={{ backgroundImage: `url(${shadowPicture(name)})` }} data-shadow="" />
      <img className={styles.glass} src={objectPicture(name)} alt="" data-glass="" draggable="false" fetchPriority="high" />
    </div>
  );
}
