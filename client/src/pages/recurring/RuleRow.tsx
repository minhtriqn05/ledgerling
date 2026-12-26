import { useTranslation } from 'react-i18next';
import type { RecurringRule } from '../../api/types.ts';
import type { Shown } from '../../data/patch.ts';
import { useJustAdded } from '../../hooks/useJustAdded.ts';
import { formatDate, formatSignedVnd } from '../../utils/format.ts';
import { lockedWhile } from '../../utils/locked.ts';
import Amount from '../../components/Amount/Amount.tsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import CardTools from '../../components/ItemCard/CardTools.tsx';
import Skeleton from '../../components/Skeleton/Skeleton.tsx';
import Switch from '../../components/Switch/Switch.tsx';
import styles from './RuleRow.module.css';

// What the "Next run" column says: a rule that is off or past its end date has no next run. Only the API works out the next
// run of a rule that is being saved.
function NextRun({ rule }: { rule: Shown<RecurringRule> }) {
  const { t } = useTranslation();
  if (rule.ended) return t('recurring.ended');
  if (!rule.active) return t('recurring.paused');
  return rule.saving ? <Skeleton width="6em" height="1em" /> : formatDate(rule.nextRunDate);
}

// One rule in the list: its note (what people call it) with the category and its wallet below, then the amount, the frequency, the next run, the Active switch, edit and delete.
// It is locked while it is being saved (data/patch.ts).
interface RuleRowProps {
  rule: Shown<RecurringRule>;
  onToggle: (rule: RecurringRule) => void;
  onEdit: (rule: RecurringRule) => void;
  onDelete: (rule: RecurringRule) => void;
}

export default function RuleRow({ rule, onToggle, onEdit, onDelete }: RuleRowProps) {
  const { t } = useTranslation();
  const justAdded = useJustAdded(rule);
  const { category, saving } = rule;
  const name = rule.note || category.name;
  // A rule without a wallet uses the default one, and says nothing about it
  const below = [rule.note && category.name, rule.wallet?.name].filter(Boolean).join(' · ');

  return (
    <li data-tools className={styles.row} data-fresh={justAdded || undefined} {...lockedWhile(saving)}>
      <div className={styles.main}>
        <CategoryMark category={category} size="md" />
        <div className={styles.words}>
          <strong className={styles.name}>{name}</strong>
          {below && <span className={styles.category}>{below}</span>}
        </div>
      </div>

      <Amount tone={category.type} className={styles.amount}>
        {formatSignedVnd(rule.amount, category.type)}
      </Amount>

      {/* A wide row has these as its own columns; a narrow one puts them on a second line that wraps when needed */}
      <div className={styles.meta}>
        <span className={styles.frequency}>{t(`recurring.${rule.frequency}`)}</span>

        <span className={styles.nextRun}>
          <span className={styles.caption}>{t('recurring.nextRun')}</span>
          <NextRun rule={rule} />
        </span>

        <Switch
          checked={rule.active}
          aria-label={t('recurring.active', { name })}
          aria-disabled={saving}
          onChange={() => onToggle(rule)}
        />

        <span className={styles.actions}>
          <CardTools
            name={name}
            tools={[
              { icon: 'edit', text: t('common.edit'), label: t('common.editName', { name }), needsNetwork: true, onClick: () => onEdit(rule) },
              { icon: 'trash', text: t('common.delete'), label: t('common.deleteName', { name }), danger: true, needsNetwork: true, onClick: () => onDelete(rule) },
            ]}
          />
        </span>
      </div>
    </li>
  );
}
