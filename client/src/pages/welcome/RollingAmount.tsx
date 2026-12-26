import type { ReactNode } from 'react';
import SrOnly from '../../components/SrOnly/SrOnly.tsx';
import styles from './RollingAmount.module.css';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

// An amount whose digits roll into place like the ones of a counter, once, when the page opens. children: the amount as text
// (<Trans> gives it as a list of one).
export default function RollingAmount({ children }: { children?: ReactNode }) {
  const text = String(children ?? '');
  return (
    <strong className={styles.amount}>
      <SrOnly>{text}</SrOnly>
      <span className={styles.digits} aria-hidden="true">
        {[...text].map((sign, index) =>
          /\d/.test(sign) ? (
            <span key={index} className={styles.reel} style={{ '--digit': Number(sign), '--turn': index }}>
              {DIGITS.map((digit) => (
                <span key={digit}>{digit}</span>
              ))}
            </span>
          ) : (
            <span key={index}>{sign}</span>
          )
        )}
      </span>
    </strong>
  );
}
