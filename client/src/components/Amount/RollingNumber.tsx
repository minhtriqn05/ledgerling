import { formatNumber, formatVnd, vndGap, vndSymbol } from '../../utils/format.ts';
import SrOnly from '../SrOnly/SrOnly.tsx';
import styles from './RollingNumber.module.css';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
// How wide each digit of Manrope is, in em, minus the tight spacing of large numbers: a narrow 1 leaves no hole
const WIDTHS = [0.584, 0.364, 0.529, 0.514, 0.544, 0.525, 0.563, 0.465, 0.543, 0.563];
const isDigit = (sign: string) => sign >= '0' && sign <= '9';

// How wide the whole number is, in em, so that one with many digits gets smaller instead of leaving the window
const lengthOf = (signs: string[]) => signs.reduce((sum, sign) => sum + (isDigit(sign) || sign === '−' ? 0.56 : 0.22), 0.4);

interface RollingNumberProps {
  value?: number;
  className?: string;
  testId?: string;
}

// The number a page leads with. Its digits roll into place like those of a counter: from 0 when the page opens, and from the old
// number to the new one when something was saved. A screen reader gets the amount as text. While the number is on its way
// (undefined) its line is kept.
export default function RollingNumber({ value, className = '', testId }: RollingNumberProps) {
  if (value === undefined) return <p className={`${styles.number} ${styles.waiting} ${className}`} data-number="" aria-hidden="true" />;
  const signs = [...formatNumber(value)];
  const turnOf = (index: number) => signs.slice(0, index).filter(isDigit).length;

  return (
    <p className={`${styles.number} ${className}`} style={{ '--length': lengthOf(signs).toFixed(2) }} data-number="">
      <SrOnly data-testid={testId}>{formatVnd(value)}</SrOnly>
      <span className={styles.digits} aria-hidden="true">
        {signs.map((sign, index) => {
          // Counted from the right: the digits that stay keep their reel when the number gets longer
          const key = signs.length - index;
          if (!isDigit(sign)) return <span key={`s${key}`}>{sign}</span>;
          return (
            <span key={key} className={styles.reel} style={{ '--digit': Number(sign), '--turn': turnOf(index), '--width': `${WIDTHS[Number(sign)]}em` }}>
              {DIGITS.map((digit) => (
                <b key={digit}>{digit}</b>
              ))}
            </span>
          );
        })}
      </span>
      <small aria-hidden="true">
        {vndGap()}
        {vndSymbol()}
      </small>
    </p>
  );
}
