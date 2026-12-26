import FittingNumber from '../Amount/FittingNumber.jsx';
import Icon from '../Icon.jsx';
import styles from './HeroStat.module.css';

// The numbers a page leads with, in the hero: <HeroStats label="Totals for October"><HeroStat .../><HeroStat .../></HeroStats>
export function HeroStats({ label, children }) {
  return (
    <section className={styles.row} aria-label={label}>
      {children}
    </section>
  );
}

// One pane of glass: a small icon, a label and the number. tone: 'income' | 'expense' colors the icon and the number; the
// label says the same in words. While the number is on its way (undefined) its place is kept, so the page below stays where
// it is when it comes.
export function HeroStat({ tone, icon, label, value, testId }) {
  return (
    <div className={styles.stat} data-hue={tone}>
      <span className={styles.head}>
        {icon && (
          <span className={styles.icon}>
            <Icon name={icon} size={14} />
          </span>
        )}
        {label}
      </span>
      <FittingNumber className={styles.value} value={value} data-testid={testId} />
    </div>
  );
}
