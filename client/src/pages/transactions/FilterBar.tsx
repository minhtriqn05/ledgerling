import { useState, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { Category } from '../../api/types.ts';
import { categoryLabel } from '../../utils/emoji.ts';
import Button from '../../components/Button/Button.tsx';
import DatePicker from '../../components/DatePicker/DatePicker.tsx';
import RetryHint from '../../components/Form/RetryHint.tsx';
import RemovableChip from '../../components/RemovableChip/RemovableChip.tsx';
import Select from '../../components/Select/Select.tsx';
import SrOnly from '../../components/SrOnly/SrOnly.tsx';
import SearchBox from './SearchBox.tsx';
import { SORT_OPTIONS, countFilters, isFiltered, type Changes } from './transactionFilters.ts';
import type { TransactionsList } from './useTransactions.ts';
import styles from './FilterBar.module.css';

// "All categories", then the categories grouped by type (a group without categories is left out)
function categoryOptions(t: TFunction, categories: Category[]) {
  const groups = ['expense', 'income', 'debt'].map((type) => ({
    group: t(`common.${type}`),
    options: categories.filter((c) => c.type === type).map((c) => ({ value: c._id, label: categoryLabel(c) })),
  }));
  return [{ value: 'all', label: t('transactions.allCategories') }, ...groups.filter((group) => group.options.length > 0)];
}

// A label text and its control (as: Select or DatePicker) side by side
type FilterFieldProps<Props> = Omit<Props, 'id' | 'className' | 'as'> & { as: ComponentType<Props>; id: string; label: string };

function FilterField<Props extends object>({ as: Control, id, label, ...control }: FilterFieldProps<Props>) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      {/* What is left are the props of the control; its id and class are set here */}
      <Control {...(control as Props)} id={id} className={styles.control} />
    </div>
  );
}

// From and To, always beside each other. Each one limits the days of the other, so a range never ends before it starts.
function DateRange({ from, to, onChange }: { from: string; to: string; onChange: (changes: Changes) => void }) {
  const { t } = useTranslation();
  return (
    <div className={styles.range}>
      <FilterField
        as={DatePicker}
        id="filter-from"
        label={t('transactions.from')}
        value={from}
        max={to || undefined}
        onChange={(value: string) => onChange({ from: value })}
        clearable
      />
      <FilterField
        as={DatePicker}
        id="filter-to"
        label={t('transactions.to')}
        value={to}
        min={from || undefined}
        onChange={(value: string) => onChange({ to: value })}
        clearable
      />
    </div>
  );
}

// Only on a phone (FilterBar.module.css): it shows the fields, which would push the list off the screen, and says how many
// of them are set
function FiltersButton({ open, count, onClick }: { open: boolean; count: number; onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <Button variant="secondary" icon="filter" className={styles.toggle} aria-expanded={open} onClick={onClick}>
      {t('transactions.filters')}
      {count > 0 && (
        <>
          <b className={styles.count} aria-hidden="true">
            {count}
          </b>
          <SrOnly>{t('transactions.activeFilters', { count })}</SrOnly>
        </>
      )}
    </Button>
  );
}

// "Tag: #work", with a button that takes the filter away. A click on a tag in the list sets it.
function ActiveTag({ tag, onRemove }: { tag: string; onRemove: () => void }) {
  const { t } = useTranslation();
  return (
    <RemovableChip removeLabel={t('transactions.removeTagFilter', { tag })} onRemove={onRemove}>
      {t('transactions.tagFilter', { tag })}
    </RemovableChip>
  );
}

// The search box and the filters above the list, or below each other beside it (pane). list: what useTransactions() gives.
export default function FilterBar({ list, pane = false }: { list: TransactionsList; pane?: boolean }) {
  const { t } = useTranslation();
  const { filters, change, clearFilters } = list;
  const { q, categoryId, walletId, tag, sort, from, to, hasRange } = filters;
  const categories = list.categories.data ?? [];
  const wallets = list.wallets.data ?? [];
  const [open, setOpen] = useState(false);
  // Both come with one request (api/together.ts), so one line speaks for both
  const retry = () => [list.categories, list.wallets].forEach((answer) => answer.reload());

  return (
    <>
      <div className={`${styles.filters} ${pane ? styles.pane : ''}`} data-open={open || undefined}>
        <div className={styles.search}>
          <SearchBox key={list.searchBox} q={q} change={change} />
          <FiltersButton open={open} count={countFilters(filters)} onClick={() => setOpen(!open)} />
        </div>
        <FilterField
          as={Select}
          id="filter-category"
          label={t('common.category')}
          value={categoryId}
          options={categoryOptions(t, categories)}
          onChange={(value: string) => change({ category: value })}
        />
        {/* Always there (every account has its Cash wallet), so the filters do not move when the wallets arrive */}
        <FilterField
          as={Select}
          id="filter-wallet"
          label={t('wallets.wallet')}
          value={walletId}
          options={[{ value: 'all', label: t('wallets.all') }, ...wallets.map((wallet) => ({ value: wallet._id, label: wallet.name }))]}
          onChange={(value: string) => change({ wallet: value })}
        />
        <FilterField
          as={Select}
          id="filter-sort"
          label={t('transactions.sortLabel')}
          value={sort}
          options={SORT_OPTIONS.map(({ value, key }) => ({ value, label: t(`transactions.sort.${key}`) }))}
          onChange={(value: string) => change({ sort: value })}
        />
        <DateRange from={from} to={to} onChange={change} />
        {tag && <ActiveTag tag={tag} onRemove={() => change({ tag: '' })} />}
        {isFiltered(filters) && (
          <Button variant="secondary" onClick={clearFilters}>
            {t('transactions.clearFilters')}
          </Button>
        )}
      </div>
      {hasRange && <p className={styles.rangeNote}>{t('transactions.rangeNote')}</p>}
      {list.categories.error && <RetryHint onRetry={retry}>{t('categories.loadFailed')}</RetryHint>}
    </>
  );
}
