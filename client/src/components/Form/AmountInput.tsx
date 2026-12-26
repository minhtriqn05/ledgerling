import { useRef, useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { formatNumber, formatVnd, vndSymbol } from '../../utils/format.ts';
import SrOnly from '../SrOnly/SrOnly.tsx';
import styles from './Form.module.css';
import { useAmountText } from './useAmountText.ts';

interface AmountInputProps extends Omit<ComponentProps<'input'>, 'value' | 'onChange'> {
  value: string;
  onChange: (digits: string) => void;
  tone?: string;
}

// The number keys of a phone have none of these. The words are for a screen reader.
const KEYS = [
  { sign: '+', name: 'amount.plus' },
  { sign: '−', name: 'amount.minus' },
  { sign: '×', name: 'amount.times' },
  { sign: '÷', name: 'amount.divided' },
  { sign: 'k', name: 'amount.thousand' },
] as const;

// The keys for a sum, on a phone. A press does not take the focus away from the box.
function SumKeys({ onKey }: { onKey: (sign: string) => void }) {
  const { t } = useTranslation();
  return (
    <div className={styles.sumKeys} role="group" aria-label={t('amount.keys')}>
      {KEYS.map(({ sign, name }) => (
        <button key={sign} type="button" aria-label={t(name)} onPointerDown={(event) => event.preventDefault()} onClick={() => onKey(sign)}>
          {sign}
        </button>
      ))}
    </div>
  );
}

// The large box for an amount of money. value and onChange hold the digits only ("185000", '' while it is empty): VND has
// no decimals, and the box shows them with dots (185.000). It also works out what is typed: 45k+30k, 350k/3 (useAmountText.ts).
// tone: 'expense' or 'income' gives the number the color of its type.
export default function AmountInput({ value, onChange, tone, ...rest }: AmountInputProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLInputElement>(null);
  // The keys come with the first visit to the box, and stay: when they went with the focus, everything below moved up in the
  // middle of the tap that took it away, and the tap missed
  const [visited, setVisited] = useState(false);
  const { text, result, type, accept } = useAmountText(value, onChange);

  function press(sign: string) {
    type(`${text}${sign}`);
    ref.current?.focus(); // the sum is worked out when the box is left
  }

  return (
    <div className={styles.amount} data-visited={visited || undefined} onFocus={() => setVisited(true)}>
      <div className={styles.amountBox}>
        <input
          ref={ref}
          className={tone ? `${styles.amountInput} ${styles[tone]}` : styles.amountInput}
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          value={text}
          onChange={(event) => type(event.target.value)}
          // The first Enter takes the result, the next one sends the form
          onKeyDown={(event) => event.key === 'Enter' && accept() && event.preventDefault()}
          onBlur={accept}
          {...rest}
        />
        {result !== null && (
          <span className={styles.sumResult} aria-hidden="true">
            = {formatNumber(result)}
          </span>
        )}
        <span className={styles.unit}>{vndSymbol()}</span>
        <SrOnly role="status">{result !== null && t('amount.result', { amount: formatVnd(result) })}</SrOnly>
      </div>
      <SumKeys onKey={press} />
    </div>
  );
}
