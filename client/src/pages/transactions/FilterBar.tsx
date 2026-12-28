import { useTranslation } from 'react-i18next';
import Button from '../../components/Button/Button.tsx';
import FilterChips from './FilterChips.tsx';
import SearchBox from './SearchBox.tsx';
import type { Selection } from './useSelection.ts';
import type { TransactionsList } from './useTransactions.ts';
import styles from './FilterBar.module.css';

interface FilterBarProps {
  list: TransactionsList;
  selection: Selection;
  onOpenFilters: () => void;
}

// Over the list: the search, the button that lets somebody choose several rows, and the filters.
// list: what useTransactions() gives, selection: what useSelection() gives.
export default function FilterBar({ list, selection, onOpenFilters }: FilterBarProps) {
  const { t } = useTranslation();
  const { active, start, clear } = selection;
  return (
    <div className={styles.bar} role="search" aria-label={t('transactions.filters')}>
      <SearchBox key={list.searchBox} q={list.filters.q} change={list.change} />
      <Button variant="secondary" aria-pressed={active} onClick={active ? clear : start}>
        {t('transactions.menu.select')}
      </Button>
      <div className={styles.chips}>
        <FilterChips list={list} onOpen={onOpenFilters} />
      </div>
    </div>
  );
}
