import styles from './PersonMark.module.css';

const COLORS = 4;

// The same person has the same color on every page and on every visit
function colorOf(name: string) {
  const sum = [...name.trim().toLowerCase()].reduce((total, letter) => total + letter.codePointAt(0)!, 0);
  return (sum % COLORS) + 1;
}

// Vietnamese people are called by their last word: "Anh Nam" is N, as on a list of contacts it would be A for half of them
const letterOf = (name: string) => [...(name.trim().split(/\s+/).at(-1) ?? '')][0]?.toUpperCase() ?? '?';

// The first letter of somebody who owes or is owed, on a round ground. The name stands next to it, so it is hidden from screen readers.
export default function PersonMark({ name, size = 52 }: { name: string; size?: number }) {
  return (
    <span className={styles.mark} style={{ '--size': `${size}px`, '--ground': `var(--person-${colorOf(name)})` }} aria-hidden="true">
      {letterOf(name)}
    </span>
  );
}
