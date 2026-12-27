import { Fragment } from 'react';
import styles from './Rising.module.css';

// A line whose words come up out of the ground, one shortly after the other. Once, when the page opens, and without a script, so
// the text is there before the code of the page. Languages without spaces come up as one piece.
export default function Rising({ children }: { children: string }) {
  return children.split(' ').map((word, index) => (
    <Fragment key={index}>
      <span className={styles.slot}>
        <span className={styles.word} style={{ '--turn': index }}>
          {word}
        </span>
      </span>{' '}
    </Fragment>
  ));
}
