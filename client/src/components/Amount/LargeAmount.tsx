import { formatNumber, vndGap, vndSymbol } from '../../utils/format.ts';
import styles from './LargeAmount.module.css';

// An amount for a large font, with its unit in a smaller one (<small>, whose look each place has of its own). It never breaks
// in two: one with many digits gets smaller instead. The box around it has container-type: inline-size.
// The unit counts as one more character.
export default function LargeAmount({ value }: { value: number }) {
  const number = formatNumber(value);
  return (
    <span className={styles.amount} style={{ '--length': number.length + 1 }}>
      {number}
      <small>
        {vndGap()}
        {vndSymbol()}
      </small>
    </span>
  );
}
