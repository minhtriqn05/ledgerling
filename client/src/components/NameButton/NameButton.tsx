import type { ReactNode } from 'react';
import styles from './NameButton.module.css';

// The name of a card or a row that opens it. A press anywhere on the card does the same: the nearest parent with a place of its own
// (position: relative) is what the button reaches over. Another button on the card stands above that with z-index: 1.
export default function NameButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={styles.name} aria-haspopup="dialog" onClick={onClick}>
      {children}
    </button>
  );
}
