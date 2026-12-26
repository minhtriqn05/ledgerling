import type { ReactNode } from 'react';
import Icon from '../Icon.tsx';
import styles from './RemovableChip.module.css';

interface RemovableChipProps {
  children: ReactNode;
  removeLabel: string;
  onRemove: () => void;
  disabled?: boolean;
}

// A tag or a filter that is set, with a button that takes it away. removeLabel: what a screen reader says for the button.
export default function RemovableChip({ children, removeLabel, onRemove, disabled = false }: RemovableChipProps) {
  return (
    <span className={styles.chip}>
      {children}
      <button type="button" className={styles.remove} aria-label={removeLabel} onClick={onRemove} disabled={disabled}>
        <Icon name="x" size={14} />
      </button>
    </span>
  );
}
