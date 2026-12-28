import { useTranslation } from 'react-i18next';
import Chip, { ChipRow } from '../Chip/Chip.tsx';
import SegmentedControl from '../SegmentedControl/SegmentedControl.tsx';
import { DEBT_ENTRIES, FIRST_KINDS, SAVING_KINDS, groupOf, type EntryGroup } from './entryKinds.ts';
import type { Entry } from './useEntry.ts';

const GROUPS = Object.keys(FIRST_KINDS) as EntryGroup[];
const EDITABLE: EntryGroup[] = ['expense', 'income'];

// Expense, income, savings or debt. Something that is edited can only change between the first two.
export default function KindSwitch({ entry: { fields, own, changeKind, saving } }: { entry: Entry }) {
  const { t } = useTranslation();
  const options = (own ? EDITABLE : GROUPS).map((group) => ({ value: group, label: t(`entry.groups.${group}`) }));
  const group = groupOf(fields.kind);
  const choose = (next: EntryGroup) => next !== group && changeKind(FIRST_KINDS[next]);
  return <SegmentedControl block label={t('common.type')} options={options} value={group} onChange={choose} disabled={saving} />;
}

// What exactly happens to the savings or the debt
export function KindChips({ entry: { fields, changeKind, saving } }: { entry: Entry }) {
  const { t } = useTranslation();
  const group = groupOf(fields.kind);
  const kinds = group === 'debt' ? DEBT_ENTRIES : SAVING_KINDS;
  return (
    <ChipRow center label={t(`entry.what.${group}`)}>
      {kinds.map((kind) => (
        <Chip key={kind} chosen={kind === fields.kind} disabled={saving} onClick={() => changeKind(kind)}>
          {t(`entry.kinds.${kind}`)}
        </Chip>
      ))}
    </ChipRow>
  );
}
