import ValleyPicture from './ValleyPicture.tsx';
import styles from './Backdrop.module.css';

// What stands still behind the whole page: the valley at night with the coin as its moon. It is a picture from the first moment;
// the canvas of the film goes over it once it can draw the same thing (useFilm.ts). Decoration only.
export default function Backdrop() {
  return (
    <div className={styles.backdrop} aria-hidden="true">
      <ValleyPicture hour="night" coin="aside" first />
      <div data-scene="canvas" className={styles.canvas} />
    </div>
  );
}
