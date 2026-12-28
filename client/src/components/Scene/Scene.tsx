import { useState } from 'react';
import { useMediaQuery } from '../../hooks/useMediaQuery.ts';
import { useSceneLight } from '../../hooks/useSceneLight.ts';
import type { Daylight } from '../../utils/daylight.ts';
import { scenePicture, type Place } from './places.ts';
import styles from './Scene.module.css';

const TALL_SCREEN = '(max-width: 699px) and (orientation: portrait)';

interface SceneProps {
  place: Place;
  light?: Daylight; // one that does not follow the hour
  dawning?: number; // from 0 to 1: how much of the morning has come over it
}

// The valley behind a page, under the light of this hour in Vietnam. Another page or another hour is another picture, which comes
// over the one before it once it is there: nothing flashes white. It says nothing a screen reader has to know.
export default function Scene({ place, light: fixed, dawning }: SceneProps) {
  const light = useSceneLight(fixed);
  const tall = useMediaQuery(TALL_SCREEN);
  const wanted = scenePicture(place, light, tall);
  // The pictures that are there, the one on show last. The one before it is kept: a step back finds it, and the browser does not say
  // a second time that it has loaded.
  const [ready, setReady] = useState<string[]>([]);
  const putLast = (picture: string) => setReady((last) => [...last.filter((other) => other !== picture), picture].slice(-2));
  if (ready.includes(wanted) && ready.at(-1) !== wanted) putLast(wanted);

  return (
    <div className={`${styles.scene} ${place === 'full' ? styles.full : ''}`} data-scene={`${place}-${light}`} aria-hidden="true">
      {[...new Set([...ready, wanted])].map((picture) => (
        <img
          key={picture}
          src={picture}
          alt=""
          decoding="async"
          fetchPriority="high"
          data-shown={picture === ready.at(-1) || undefined}
          onLoad={() => putLast(picture)}
        />
      ))}
      {dawning !== undefined && <img src={scenePicture(place, 'dawn', tall)} alt="" className={styles.morning} style={{ opacity: dawning }} />}
      <span className={styles.shade} />
      <span className={styles.sky} />
    </div>
  );
}
