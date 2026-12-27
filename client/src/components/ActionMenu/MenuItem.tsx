import type { ReactNode } from 'react';
import Icon, { type IconName } from '../Icon.tsx';
import styles from './MenuItem.module.css';

interface MenuItemProps {
  icon?: IconName;
  mark?: ReactNode; // in the place of the icon
  hint?: string; // the key that does the same
  danger?: boolean;
  disabled?: boolean;
  title?: string; // why it is locked
  onClick: () => void;
  children: ReactNode;
}

// One line of a menu
export default function MenuItem({ icon, mark, hint, danger = false, disabled, title, onClick, children }: MenuItemProps) {
  return (
    <button type="button" role="menuitem" className={`${styles.item} ${danger ? styles.danger : ''}`} disabled={disabled} title={title} onClick={onClick}>
      {icon ? <Icon name={icon} size={18} /> : mark}
      <span className={styles.name}>{children}</span>
      {hint && (
        <kbd className={styles.hint} aria-hidden="true">
          {hint}
        </kbd>
      )}
    </button>
  );
}
