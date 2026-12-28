import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { allTags } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import Button from '../../components/Button/Button.tsx';
import Chip, { ChipRow } from '../../components/Chip/Chip.tsx';
import CategoryPicker from '../../components/Entry/CategoryPicker.tsx';
import DateField from '../../components/Form/DateField.tsx';
import FieldGroup from '../../components/Form/FieldGroup.tsx';
import RetryHint from '../../components/Form/RetryHint.tsx';
import Modal from '../../components/Modal/Modal.tsx';
import { SORT_OPTIONS } from './transactionFilters.ts';
import type { TransactionsList } from './useTransactions.ts';
import styles from './FilterSheet.module.css';

interface ChoicesProps {
  label: string;
  options: { value: string; text: ReactNode }[];
  chosen: string;
  onChoose: (value: string) => void;
}

function Choices({ label, options, chosen, onChoose }: ChoicesProps) {
  return (
    <FieldGroup label={label}>
      <ChipRow>
        {options.map(({ value, text }) => (
          <Chip key={value} chosen={value === chosen} onClick={() => onChoose(value)}>
            {text}
          </Chip>
        ))}
      </ChipRow>
    </FieldGroup>
  );
}

// From and To, always beside each other. Each one limits the days of the other, so a range never ends before it starts.
function DateRange({ list: { filters, change } }: { list: TransactionsList }) {
  const { t } = useTranslation();
  const { from, to } = filters;
  return (
    <div className={styles.range}>
      <DateField label={t('transactions.from')} value={from} max={to || undefined} onChange={(day) => change({ from: day })} clearable />
      <DateField label={t('transactions.to')} value={to} min={from || undefined} onChange={(day) => change({ to: day })} clearable />
    </div>
  );
}

// All the filters of the list. Each one works at once: the list behind the sheet follows. list: what useTransactions() gives.
export default function FilterSheet({ list, onClose }: { list: TransactionsList; onClose: () => void }) {
  const { t } = useTranslation();
  const { data: tags } = useAnswer(allTags);
  const { filters, change, clearFilters, categories, wallets } = list;
  const all = { value: 'all', text: t('transactions.kinds.all') };
  const chosenKind = filters.kind === 'saving' ? 'all' : filters.kind;
  const choices = (categories.data ?? []).filter(({ type }) => (chosenKind === 'all' ? type === 'expense' : type === chosenKind));
  // Both come with one request (api/together.ts), so one line speaks for both
  const retry = () => [categories, wallets].forEach((answer) => void answer.reload());

  return (
    <Modal title={t('transactions.filters')} onClose={onClose}>
      <Choices
        label={t('transactions.sortLabel')}
        options={SORT_OPTIONS.map(({ value, key }) => ({ value, text: t(`transactions.sort.${key}`) }))}
        chosen={filters.sort}
        onChoose={(sort) => change({ sort })}
      />
      <Choices
        label={t('wallets.wallet')}
        options={[all, ...(wallets.data ?? []).map(({ _id, name }) => ({ value: _id, text: name }))]}
        chosen={filters.walletId}
        onChoose={(wallet) => change({ wallet })}
      />
      {tags && tags.length > 0 && (
        <Choices
          label={t('common.tags')}
          options={[{ ...all, value: '' }, ...tags.map(({ tag }) => ({ value: tag, text: `#${tag}` }))]}
          chosen={filters.tag}
          onChoose={(tag) => change({ tag })}
        />
      )}
      <DateRange list={list} />
      {categories.error && <RetryHint onRetry={retry}>{t('categories.loadFailed')}</RetryHint>}
      <CategoryPicker
        showLabel
        size={46}
        categories={choices}
        chosen={filters.categoryId}
        onChoose={(id) => change({ category: id === filters.categoryId ? '' : id })}
      />
      <div className={styles.foot}>
        <Button variant="secondary" onClick={clearFilters}>
          {t('transactions.clearFilters')}
        </Button>
        <Button onClick={onClose}>{t('transactions.showResults')}</Button>
      </div>
    </Modal>
  );
}
