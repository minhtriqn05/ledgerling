import styles from './Skeleton.module.css';

// A grey block which holds the place of text or a picture while data loads.
// width / height are any CSS length; round makes it a circle or a pill; inline puts it into a line of text.
interface SkeletonProps {
  width?: string;
  height?: string;
  round?: boolean;
  inline?: boolean;
}

export default function Skeleton({ width = '100%', height, round = false, inline = false }: SkeletonProps) {
  const className = [styles.block, round && styles.round, inline && styles.inline].filter(Boolean).join(' ');
  return <span className={className} style={{ width, height }} aria-hidden="true" />;
}

// The place of a number (or a few words) that stands alone in its line: as high as that line, so nothing moves when it comes
export function WaitingText({ width = '7ch' }: { width?: string }) {
  return <Skeleton width={width} height="1lh" />;
}

// Placeholder for a table or a list: a round mark, two lines of text and an amount on each row.
// height: that of a real row. A page can set --row-height in its css instead, when it depends on the width of the screen.
// head: there is a line above the rows (the titles of a table).
export function SkeletonRows({ count = 6, height, head = false }: { count?: number; height?: string; head?: boolean }) {
  return (
    <div className={styles.rows} style={{ '--row-height': height }} aria-hidden="true">
      {head && <span className={styles.head} />}
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={styles.row}>
          <Skeleton width="36px" height="36px" round />
          <div className={styles.lines}>
            <Skeleton width="45%" height="14px" />
            <Skeleton width="25%" height="12px" />
          </div>
          <Skeleton width="84px" height="16px" />
        </div>
      ))}
    </div>
  );
}

// Placeholder for a grid of cards (CardGrid): as wide and as high as the cards that come.
// minWidth: the same as that of the grid. height: that of a real card.
export function SkeletonCards({ count = 3, minWidth = '200px', height }: { count?: number; minWidth?: string; height?: string }) {
  return (
    <div className={styles.cards} style={{ '--card-width': minWidth, '--card-height': height }} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={styles.card}>
          <Skeleton width="40px" height="40px" round />
          <Skeleton width="60%" height="16px" />
          <Skeleton width="90%" height="12px" />
        </div>
      ))}
    </div>
  );
}
