import { useTranslation } from 'react-i18next';
import { categoryLabel } from '../../utils/emoji.js';
import Button from '../../components/Button/Button.jsx';
import DatePicker from '../../components/DatePicker/DatePicker.jsx';
import RemovableChip from '../../components/RemovableChip/RemovableChip.jsx';
import Select from '../../components/Select/Select.jsx';
import SearchBox from './SearchBox.jsx';
import { SORT_OPTIONS, isFiltered } from './transactionFilters.js';
import styles from './FilterBar.module.css';

// "All categories", then the categories grouped by type (a group without categories is left out)
function categoryOptions(t, categories) {
  const groups = ['expense', 'income', 'debt'].map((type) => ({
    group: t(`common.${type}`),
    options: categories.filter((c) => c.type === type).map((c) => ({ value: c._id, label: categoryLabel(c) })),
  }));
  return [{ value: 'all', label: t('transactions.allCategories') }, ...groups.filter((group) => group.options.length > 0)];
}

// A label text and its control (as: Select or DatePicker) side by side
function FilterField({ as: Control, id, label, ...control }) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <Control id={id} className={styles.control} {...control} />
    </div>
  );
}

// From and To. Each one limits the days of the other, so a range never ends before it starts.
function DateRange({ from, to, onChange }) {
  const { t } = useTranslation();
  return (
    <>
      <FilterField
        as={DatePicker}
        id="filter-from"
        label={t('transactions.from')}
        value={from}
        max={to || undefined}
        onChange={(value) => onChange({ from: value })}
        clearable
      />
      <FilterField
        as={DatePicker}
        id="filter-to"
        label={t('transactions.to')}
        value={to}
        min={from || undefined}
        onChange={(value) => onChange({ to: value })}
        clearable
      />
    </>
  );
}

// "Tag: #work", with a button that takes the filter away. A click on a tag in the list sets it.
function ActiveTag({ tag, onRemove }) {
  const { t } = useTranslation();
  return (
    <RemovableChip removeLabel={t('transactions.removeTagFilter', { tag })} onRemove={onRemove}>
      {t('transactions.tagFilter', { tag })}
    </RemovableChip>
  );
}

// The search box and the filters above the list. list: what useTransactions() gives.
export default function FilterBar({ list }) {
  const { t } = useTranslation();
  const { filters, search, categories, wallets, changeFilters, clearFilters } = list;
  const { categoryId, walletId, tag, sort, from, to, hasRange } = filters;

  return (
    <>
      <div className={styles.filters}>
        <SearchBox value={search.text} onChange={search.setText} onClear={search.clear} />
        <FilterField
          as={Select}
          id="filter-category"
          label={t('common.category')}
          value={categoryId}
          options={categoryOptions(t, categories)}
          onChange={(value) => changeFilters({ category: value })}
        />
        {/* Always there (every account has its Cash wallet), so the filters do not move when the wallets arrive */}
        <FilterField
          as={Select}
          id="filter-wallet"
          label={t('wallets.wallet')}
          value={walletId}
          options={[{ value: 'all', label: t('wallets.all') }, ...wallets.map((wallet) => ({ value: wallet._id, label: wallet.name }))]}
          onChange={(value) => changeFilters({ wallet: value })}
        />
        <FilterField
          as={Select}
          id="filter-sort"
          label={t('transactions.sortLabel')}
          value={sort}
          options={SORT_OPTIONS.map(({ value, key }) => ({ value, label: t(`transactions.sort.${key}`) }))}
          onChange={(value) => changeFilters({ sort: value })}
        />
        <DateRange from={from} to={to} onChange={changeFilters} />
        {tag && <ActiveTag tag={tag} onRemove={() => changeFilters({ tag: '' })} />}
        {(isFiltered(filters) || search.text.trim() !== '') && (
          <Button variant="secondary" onClick={clearFilters}>
            {t('transactions.clearFilters')}
          </Button>
        )}
      </div>
      {hasRange && <p className={styles.rangeNote}>{t('transactions.rangeNote')}</p>}
    </>
  );
}
