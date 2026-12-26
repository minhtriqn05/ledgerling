import { formatNumber, vndSymbol } from '../../utils/format.js';
import styles from './Form.module.css';

// The large box for an amount of money. value and onChange hold the digits only ("185000", '' while it is empty): VND has
// no decimals, and the box shows them with dots (185.000).
// tone: 'expense' or 'income' gives the number the color of its type.
export default function AmountInput({ value, onChange, tone, maxDigits = 12, ...rest }) {
  return (
    <div className={styles.amountBox}>
      <input
        className={tone ? `${styles.amountInput} ${styles[tone]}` : styles.amountInput}
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        value={value ? formatNumber(Number(value)) : ''}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, maxDigits))}
        {...rest}
      />
      <span>{vndSymbol()}</span>
    </div>
  );
}
