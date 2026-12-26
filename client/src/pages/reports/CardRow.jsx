import styles from './CardRow.module.css';

// The number cards of a report next to each other. label: what they are about, for screen readers.
export default function CardRow({ label, children }) {
  return (
    <section className={styles.row} aria-label={label}>
      {children}
    </section>
  );
}
