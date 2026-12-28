import type { ComponentProps } from 'react';
import Icon, { type IconName } from '../Icon.tsx';
import { useOfflineLock } from '../../hooks/useOnline.ts';
import styles from './IconButton.module.css';

// Round button that shows only an icon. `label` is read by screen readers, because there is no visible text.
// `danger` turns it red on hover (for delete), `filled` gives it a ground of its own. `needsNetwork`: locked while offline, like Button.
// Any other prop (onClick...) goes straight to the <button>.
interface IconButtonProps extends ComponentProps<'button'> {
  icon: IconName;
  label: string;
  size?: number;
  danger?: boolean;
  filled?: boolean;
  needsNetwork?: boolean;
}

export default function IconButton({ icon, label, size = 18, danger = false, filled = false, needsNetwork = false, disabled, ...rest }: IconButtonProps) {
  const { locked, note } = useOfflineLock(needsNetwork);
  return (
    <button
      type="button"
      className={`${styles.button} ${filled ? styles.filled : ''} ${danger ? styles.danger : ''}`}
      aria-label={label}
      disabled={disabled || locked}
      title={note}
      {...rest}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}
