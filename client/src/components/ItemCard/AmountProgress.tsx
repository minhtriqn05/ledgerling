import type { ReactNode } from 'react';
import { formatVnd } from '../../utils/format.ts';
import Vnd from '../Amount/Vnd.tsx';
import ProgressBar from '../ProgressBar/ProgressBar.tsx';
import Skeleton from '../Skeleton/Skeleton.tsx';
import styles from './ItemCard.module.css';

// How far an amount has come: "1.200.000đ / 3.000.000đ" (or the amount alone, without a total), what it means (caption,
// optional), a bar in the --tone of the card, and two short texts below the bar (children).
// titleId: the title of the card, which names the bar. percent: 0 to 100. percentText: what screen readers say for it.
// saving: only the API can work out the new share (and the amount of a new card), so their places stay empty until it answers.
interface AmountProgressProps {
  titleId: string;
  amount?: number;
  total?: number;
  caption?: ReactNode;
  percent: number;
  percentText?: string;
  saving?: boolean;
  children?: ReactNode;
}

export default function AmountProgress(props: AmountProgressProps) {
  const { titleId, amount, total, caption, percent, percentText, saving, children } = props;
  return (
    <>
      <p className={styles.amounts}>
        <strong>
          <Vnd value={amount} />
        </strong>
        {total !== undefined && <span> / {formatVnd(total)}</span>}
      </p>
      {caption && <p className={styles.caption}>{caption}</p>}

      <ProgressBar percent={saving ? 0 : percent} percentText={percentText} aria-labelledby={titleId} />
      <div className={styles.belowBar}>{saving ? <Skeleton width="45%" height="1.2em" /> : children}</div>
    </>
  );
}
