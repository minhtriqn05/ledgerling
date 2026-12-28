import { useTranslation } from 'react-i18next';
import type { RecurringRule } from '../../api/types.ts';
import type { Shown } from '../../data/patch.ts';
import { useJustAdded } from '../../hooks/useJustAdded.ts';
import { formatSignedVnd } from '../../utils/format.ts';
import { lockedWhile } from '../../utils/locked.ts';
import { formatDayShort, toDateInput } from '../../utils/vnDate.ts';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import CardTools from '../../components/CardTools/CardTools.tsx';
import NameButton from '../../components/NameButton/NameButton.tsx';
import Switch from '../../components/Switch/Switch.tsx';
import lineStyles from '../../components/TransactionLine/TransactionLine.module.css';
import styles from './RuleRow.module.css';

// A rule that is off or past its end date has no next run. Only the API works out the next run of a rule that is being saved.
function NextRun({ rule }: { rule: Shown<RecurringRule> }) {
  const { t } = useTranslation();
  if (rule.ended) return t('recurring.ended');
  if (!rule.active) return t('recurring.paused');
  return rule.saving ? '…' : t('recurring.nextOn', { date: formatDayShort(toDateInput(rule.nextRunDate)) });
}

interface RuleRowProps {
  rule: Shown<RecurringRule>;
  onToggle: (rule: RecurringRule) => void;
  onEdit: (rule: RecurringRule) => void;
  onDelete: (rule: RecurringRule) => void;
}

// One rule: its note (what people call it) or its category, how often and when next, the amount, and the switch that lets it write.
// A press on it opens its form; a right click has the same and more. It is locked while it is being saved (data/patch.ts).
export default function RuleRow({ rule, onToggle, onEdit, onDelete }: RuleRowProps) {
  const { t } = useTranslation();
  const justAdded = useJustAdded(rule);
  const { category, saving, active, ended } = rule;
  const name = rule.note || category.name;

  return (
    <li
      data-tools
      className={`${lineStyles.line} ${styles.row}`}
      data-off={!active || ended || undefined}
      data-fresh={justAdded || undefined}
      data-testid="rule-row"
      {...lockedWhile(saving)}
    >
      <CategoryMark category={category} />
      <span className={lineStyles.words}>
        <b>
          <NameButton onClick={() => onEdit(rule)}>{name}</NameButton>
        </b>
        <small className={lineStyles.about}>
          {t(`entry.repeat.${rule.frequency}`)} · <NextRun rule={rule} />
        </small>
      </span>
      <span className={`${lineStyles.amount} ${styles.amount}`} data-tone={category.type}>
        {formatSignedVnd(rule.amount, category.type)}
      </span>
      <Switch checked={active} aria-label={t('recurring.active', { name })} aria-disabled={saving} onChange={() => onToggle(rule)} />
      <CardTools
        name={name}
        tools={[
          { icon: 'edit', text: t('common.edit'), needsNetwork: true, onClick: () => onEdit(rule) },
          { icon: 'trash', text: t('common.delete'), danger: true, needsNetwork: true, onClick: () => onDelete(rule) },
        ]}
      />
    </li>
  );
}
