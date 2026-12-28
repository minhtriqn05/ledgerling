import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { formatDayShort } from '../../utils/vnDate.ts';
import Chip, { ChipRow } from '../../components/Chip/Chip.tsx';
import Icon from '../../components/Icon.tsx';
import { KINDS, SORT_OPTIONS, type Changes, type Filters } from './transactionFilters.ts';
import type { TransactionsList } from './useTransactions.ts';

// "1/10 to 25/10", one day alone, or a range that is open on one side
function rangeText(t: TFunction, { from, to }: Pick<Filters, 'from' | 'to'>) {
  if (from && from === to) return formatDayShort(from);
  if (!to) return t('transactions.fromDate', { date: formatDayShort(from) });
  if (!from) return t('transactions.untilDate', { date: formatDayShort(to) });
  return t('transactions.fromTo', { from: formatDayShort(from), to: formatDayShort(to) });
}

// What the sheet has set, as { text, and what takes it away }
function activeFilters(t: TFunction, { filters, categories, wallets }: TransactionsList): { text: string; without: Changes }[] {
  const { categoryId, walletId, tag, sort, hasRange } = filters;
  const sorted = SORT_OPTIONS.find(({ value }) => value === sort)!.key;
  // A category that was just deleted has no name any more, and its filter must still be possible to take away
  const nameIn = (list: { _id: string; name: string }[] | null, id: string) => list?.find(({ _id }) => _id === id)?.name ?? '…';
  return [
    categoryId !== 'all' && { text: nameIn(categories.data, categoryId), without: { category: '' } },
    walletId !== 'all' && { text: nameIn(wallets.data, walletId), without: { wallet: '' } },
    tag !== '' && { text: `#${tag}`, without: { tag: '' } },
    hasRange && { text: rangeText(t, filters), without: { from: '', to: '' } },
    sorted !== 'newest' && { text: t(`transactions.sort.${sorted}`), without: { sort: '' } },
  ].filter((one) => one !== false);
}

interface FilterChipsProps {
  list: TransactionsList;
  onOpen: () => void;
}

// The line under the search: a chip that opens all filters, one for each filter that is set, which takes it away, and the kinds
export default function FilterChips({ list, onOpen }: FilterChipsProps) {
  const { t } = useTranslation();
  const { filters, change } = list;
  return (
    <ChipRow label={t('transactions.filters')}>
      <Chip aria-haspopup="dialog" onClick={onOpen}>
        <Icon name="filter" size={17} />
        {t('transactions.filters')}
      </Chip>
      {activeFilters(t, list).map(({ text, without }) => (
        <Chip key={Object.keys(without)[0]} data-active="" aria-label={t('transactions.removeFilter', { filter: text })} onClick={() => change(without)}>
          {text}
          <Icon name="x" size={16} />
        </Chip>
      ))}
      {KINDS.map((kind) => (
        <Chip key={kind} chosen={filters.kind === kind} onClick={() => change({ kind })}>
          {t(`transactions.kinds.${kind}`)}
        </Chip>
      ))}
    </ChipRow>
  );
}
