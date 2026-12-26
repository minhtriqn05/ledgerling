import { formatVnd } from '../../utils/format.js';
import ProgressBar from '../ProgressBar/ProgressBar.jsx';
import styles from './ItemCard.module.css';

// How far an amount has come: "1.200.000đ / 3.000.000đ", what it means (caption, optional), a bar in the --tone of the card,
// and two short texts below the bar (children).
// titleId: the title of the card, which names the bar. percent: 0 to 100. percentText: what screen readers say for it.
export default function AmountProgress({ titleId, amount, total, caption, percent, percentText, children }) {
  return (
    <>
      <p className={styles.amounts}>
        <strong>{formatVnd(amount)}</strong>
        <span> / {formatVnd(total)}</span>
      </p>
      {caption && <p className={styles.caption}>{caption}</p>}

      <ProgressBar percent={percent} percentText={percentText} aria-labelledby={titleId} />
      <div className={styles.belowBar}>{children}</div>
    </>
  );
}
