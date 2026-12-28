import { useTranslation } from 'react-i18next';
import type { Row } from '../../outbox/entry.ts';
import { formatVnd } from '../../utils/format.ts';
import { isSettled } from '../../utils/locked.ts';
import Button from '../../components/Button/Button.tsx';
import IconButton from '../../components/IconButton/IconButton.tsx';
import styles from './SelectionBar.module.css';
import type { Selection } from './useSelection.ts';

interface SelectionBarProps {
  rows: Row[];
  selection: Selection;
  onChangeCategory: () => void;
  onDelete: () => void;
}

// At the bottom of the list while rows are being chosen: how many and how much they are, and what can be done with them. The count is
// announced politely when it changes. One in another currency is in no sum of the app.
export default function SelectionBar({ rows, selection, onChangeCategory, onDelete }: SelectionBarProps) {
  const { t } = useTranslation();
  const { ids, toggleAll, clear } = selection;
  const chosen = rows.filter(({ _id }) => ids.has(_id));
  const amount = chosen.reduce((sum, row) => sum + (row.currency === 'VND' ? Math.abs(row.amount) : 0), 0);
  const all = chosen.length > 0 && chosen.length === rows.filter(isSettled).length;

  return (
    <div className={styles.bar} role="region" aria-label={t('transactions.bulkActions')}>
      <b role="status">
        {chosen.length > 0 ? t('transactions.selected', { count: chosen.length, amount: formatVnd(amount) }) : t('transactions.chooseRows')}
      </b>
      <Button size="sm" variant="secondary" aria-pressed={all} onClick={() => toggleAll(!all)}>
        {t('transactions.selectAll')}
      </Button>
      <Button needsNetwork size="sm" onClick={onChangeCategory} disabled={chosen.length === 0}>
        {t('transactions.changeCategory')}
      </Button>
      <Button needsNetwork size="sm" variant="danger" onClick={onDelete} disabled={chosen.length === 0}>
        {t('common.delete')}
      </Button>
      <IconButton icon="x" label={t('transactions.clearSelection')} onClick={clear} />
    </div>
  );
}
