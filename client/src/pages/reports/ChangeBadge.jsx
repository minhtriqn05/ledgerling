import { describeChange } from '../../utils/reports.js';
import Icon from '../../components/Icon.jsx';
import SrOnly from '../../components/SrOnly/SrOnly.jsx';
import styles from './ChangeBadge.module.css';

// "↑ 13.6%" / "↓ 8%" / "0%" / "New": the change from the same period last month as a small pill.
// change and kind: as in describeChange (utils/reports.js).
// The arrow and the number carry the meaning; the color only backs them up. A screen reader gets a full sentence.
export default function ChangeBadge({ change, kind }) {
  const { direction, tone, label, description } = describeChange(change, kind);

  return (
    <span className={`${styles.badge} ${styles[tone]}`}>
      <SrOnly data-testid="change-description">{description}</SrOnly>
      <span aria-hidden="true" className={styles.content}>
        {direction === 'up' && <Icon name="arrowUp" size={14} />}
        {direction === 'down' && <Icon name="arrowDown" size={14} />}
        {label}
      </span>
    </span>
  );
}
