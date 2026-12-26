import { COIN, FILM_PICTURES } from './pictures.ts';
import styles from './ValleyPicture.module.css';

interface ValleyPictureProps {
  hour: 'night' | 'dawn' | 'noon' | 'dusk';
  coin?: 'aside' | 'above'; // where the coin hangs: beside the words of the first scene, or over those of the last one
  first?: boolean; // the first thing on the screen: the browser gets it before anything else, and paints it together with the words
}

// The valley as a picture: what is there before the film plays, and instead of it
export default function ValleyPicture({ hour, coin, first = false }: ValleyPictureProps) {
  const { wide, tall } = FILM_PICTURES[hour];
  const loading = first ? { fetchPriority: 'high' as const, decoding: 'sync' as const } : { loading: 'lazy' as const, decoding: 'async' as const };
  return (
    <div className={styles.valley} aria-hidden="true">
      <picture>
        <source media="(orientation: portrait)" srcSet={tall} width="1080" height="1920" />
        <img src={wide} width="2560" height="1440" alt="" {...loading} />
      </picture>
      {coin && (
        <picture className={`${styles.coin} ${styles[coin]}`}>
          <source media="(orientation: portrait)" srcSet={COIN.tall} />
          <img src={COIN.wide} alt="" {...loading} />
        </picture>
      )}
    </div>
  );
}
