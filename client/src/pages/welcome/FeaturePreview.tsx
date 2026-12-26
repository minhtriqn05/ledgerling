import { useTranslation } from 'react-i18next';
import { formatCompact, formatPercent, formatVnd } from '../../utils/format.ts';
import Icon from '../../components/Icon.tsx';
import styles from './FeaturePreview.module.css';

function QuickAddPreview() {
  const { t } = useTranslation();
  return (
    <div className={styles.previewQuick}>
      <span className={styles.previewInput}>
        <Icon name="plus" size={16} />
        {t('welcome.features.quickAddExample')}
        <i className={styles.caret} />
      </span>
      <span className={styles.previewRow}>
        <span className={styles.previewMark}>
          <Icon name="transactions" size={16} />
        </span>
        <b>−{formatVnd(35000)}</b>
      </span>
    </div>
  );
}

function BudgetPreview() {
  return (
    <div className={styles.previewBars}>
      {[
        { percent: 53, tone: 'var(--color-income)' },
        { percent: 89, tone: 'var(--accent-sun)' },
        { percent: 100, label: 132, tone: 'var(--color-expense)' },
      ].map(({ percent, label, tone }) => (
        <span key={tone} className={styles.previewBar}>
          <span style={{ width: `${percent}%`, background: tone }} />
          <small>{formatPercent(label ?? percent)}</small>
        </span>
      ))}
    </div>
  );
}

function RecurringPreview() {
  return (
    <div className={styles.previewDots}>
      {Array.from({ length: 28 }, (_, day) => (
        <i key={day} className={day === 0 || day === 14 ? styles.dotOn : ''} />
      ))}
    </div>
  );
}

function GoalPreview() {
  const circumference = 2 * Math.PI * 34;
  return (
    <div className={styles.previewRing}>
      <svg viewBox="0 0 84 84" width="84" height="84">
        <circle cx="42" cy="42" r="34" fill="none" stroke="var(--chart-bar-track)" strokeWidth="9" />
        <circle
          cx="42"
          cy="42"
          r="34"
          fill="none"
          stroke="var(--color-income)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${circumference * 0.62} ${circumference}`}
          transform="rotate(-90 42 42)"
        />
      </svg>
      <strong>{formatPercent(62)}</strong>
    </div>
  );
}

function ReportPreview() {
  const months = [34, 52, 41, 68, 58, 100];
  return (
    <div className={styles.previewCapsules}>
      {months.map((height, index) => (
        <span key={index} className={styles.capsuleTrack}>
          <span className={index === months.length - 1 ? styles.capsuleNow : ''} style={{ height: `${height}%` }} />
        </span>
      ))}
      <small>{formatCompact(6400000)}</small>
    </div>
  );
}

function DevicesPreview() {
  return (
    <div className={styles.previewLanguages}>
      {['EN', 'VI', 'FR', 'DE', 'ES', '中文', '日本語', '한국어'].map((language) => (
        <span key={language}>{language}</span>
      ))}
    </div>
  );
}

const PREVIEWS = {
  transactions: QuickAddPreview,
  budgets: BudgetPreview,
  recurring: RecurringPreview,
  goals: GoalPreview,
  reports: ReportPreview,
  devices: DevicesPreview,
};

export type Feature = keyof typeof PREVIEWS;

// The small drawing in the card of a feature (its key in Features.tsx). Decoration only: the text of the card says the same.
export default function FeaturePreview({ feature }: { feature: Feature }) {
  const Preview = PREVIEWS[feature];
  return <Preview />;
}
