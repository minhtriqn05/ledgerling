import { useTranslation } from 'react-i18next';
import type { Transaction } from '../../api/types.ts';
import type { Shown } from '../../data/patch.ts';
import Button from '../../components/Button/Button.tsx';
import SelectionBox from './SelectionBox.tsx';
import styles from './TransactionList.module.css';

interface SelectionToolsProps {
  rows: Shown<Transaction>[];
  selectedIds: Set<string>;
  selecting: boolean;
  onSelecting?: (on: boolean) => void;
  onToggleAll?: (checked: boolean) => void;
}

// The "select all" box: checked when every row that can be is selected, "mixed" (a dash) when only some are. On a phone the
// boxes come with a button first (or by holding a row), so they do not take room from the notes.
export default function SelectionTools({ rows, selectedIds, selecting, onSelecting, onToggleAll }: SelectionToolsProps) {
  const { t } = useTranslation();
  const count = rows.filter((row) => selectedIds.has(row._id)).length;
  const all = count > 0 && count === rows.filter((row) => !row.saving).length;

  return (
    <div className={styles.tools}>
      <label className={styles.selectAll}>
        <SelectionBox
          label={t('transactions.selectAllOnPage')}
          checked={all}
          mixed={count > 0 && !all}
          onChange={(checked) => onToggleAll?.(checked)}
        />
        <span>{t('transactions.selectAll')}</span>
      </label>
      {onSelecting && (
        <Button variant="secondary" size="sm" className={styles.selectButton} aria-pressed={selecting} onClick={() => onSelecting(!selecting)}>
          {t(selecting ? 'transactions.selectDone' : 'transactions.menu.select')}
        </Button>
      )}
    </div>
  );
}
