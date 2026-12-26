import { useTranslation } from 'react-i18next';
import { useJustAdded } from '../../hooks/useJustAdded.js';
import { formatDate, formatSignedVnd } from '../../utils/format.js';
import { lockedWhile } from '../../utils/locked.js';
import Amount from '../../components/Amount/Amount.jsx';
import IconButton from '../../components/IconButton/IconButton.jsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.jsx';
import Skeleton from '../../components/Skeleton/Skeleton.jsx';
import Switch from '../../components/Switch/Switch.jsx';
import styles from './RuleRow.module.css';

// What the "Next run" column says: a rule that is off or past its end date has no next run. Only the API works out the next
// run of a rule that is being saved.
function NextRun({ rule }) {
  const { t } = useTranslation();
  if (rule.ended) return t('recurring.ended');
  if (!rule.active) return t('recurring.paused');
  return rule.saving ? <Skeleton width="6em" height="1em" /> : formatDate(rule.nextRunDate);
}

// One rule in the list: its note (what people call it) with the category and its wallet below, then the amount, the frequency, the next run, the Active switch, edit and delete.
// It is locked while it is being saved (data/patch.js).
export default function RuleRow({ rule, onToggle, onEdit, onDelete }) {
  const { t } = useTranslation();
  const justAdded = useJustAdded(rule);
  const { category, saving } = rule;
  const name = rule.note || category.name;
  // A rule without a wallet uses the default one, and says nothing about it
  const below = [rule.note && category.name, rule.wallet?.name].filter(Boolean).join(' · ');

  return (
    <li className={styles.row} data-fresh={justAdded || undefined} {...lockedWhile(saving)}>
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
          <IconButton needsNetwork icon="edit" label={t('common.editName', { name })} onClick={() => onEdit(rule)} />
          <IconButton needsNetwork icon="trash" label={t('common.deleteName', { name })} danger onClick={() => onDelete(rule)} />
        </span>
      </div>
    </li>
  );
}
