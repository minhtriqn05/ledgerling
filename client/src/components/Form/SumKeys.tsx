import { useTranslation } from 'react-i18next';
import styles from './Form.module.css';

// The number keys of a phone have none of these. The words are for a screen reader.
const KEYS = [
  { sign: '+', name: 'amount.plus' },
  { sign: '−', name: 'amount.minus' },
  { sign: '×', name: 'amount.times' },
  { sign: '÷', name: 'amount.divided' },
  { sign: 'k', name: 'amount.thousand' },
] as const;

// The keys for a sum, on a phone. A press does not take the focus away from the box.
export default function SumKeys({ onKey, className = '' }: { onKey: (sign: string) => void; className?: string }) {
  const { t } = useTranslation();
  return (
    <div className={`${styles.sumKeys} ${className}`} role="group" aria-label={t('amount.keys')}>
      {KEYS.map(({ sign, name }) => (
        <button key={sign} type="button" aria-label={t(name)} onPointerDown={(event) => event.preventDefault()} onClick={() => onKey(sign)}>
          {sign}
        </button>
      ))}
    </div>
  );
}
