import { useTranslation } from 'react-i18next';
import Vnd from '../Amount/Vnd.tsx';
import styles from './Entry.module.css';
import { isPayment } from './entryKinds.ts';
import type { Entry } from './useEntry.ts';

// Above the button: what can still be used once this is saved, or why it cannot be saved
export default function EntryResult({ entry: { fields, debt, most, refusal, left } }: { entry: Entry }) {
  const { t } = useTranslation();
  if (!refusal && left === null) return null;
  const isLast = isPayment(fields.kind) && debt && Number(fields.amount) === most;
  return (
    <p className={refusal ? `${styles.result} ${styles.refused}` : styles.result} role="status">
      <span>{refusal || (isLast ? t('entry.settles', { person: debt.person }) : t('entry.left'))}</span>
      {!refusal && (
        <b>
          <Vnd value={left!} />
        </b>
      )}
    </p>
  );
}
