import type { ComponentProps } from 'react';
import Icon, { type IconName } from '../Icon.tsx';
import { useOfflineLock } from '../../hooks/useOnline.ts';
import styles from './Button.module.css';

// Pill button. `variant` picks the colors: 'primary' (default), 'secondary' (e.g. Cancel), 'danger' (Delete), and on a scene
// 'light' (the main one) or 'glass'.
// `icon` adds an icon on the left, `block` makes the button fill the width of its container, size="sm" is the small one.
// `needsNetwork` is for a button that writes to the API: it is locked while offline, with a note as its tooltip.
// `iconOnPhone`: on a phone only the icon is drawn. The words stay for a screen reader.
// Any other prop (type, onClick...) goes straight to the <button>.
interface ButtonProps extends ComponentProps<'button'> {
  variant?: 'primary' | 'secondary' | 'danger' | 'light' | 'glass';
  size?: 'sm';
  icon?: IconName;
  block?: boolean;
  needsNetwork?: boolean;
  iconOnPhone?: boolean;
}

export default function Button({
  variant = 'primary', size, icon, block = false, needsNetwork = false, iconOnPhone = false, disabled, title, className = '', children, ...rest
}: ButtonProps) {
  const { locked, note } = useOfflineLock(needsNetwork);
  const classes = [styles.button, styles[variant], size === 'sm' ? styles.small : '', block ? styles.block : '', iconOnPhone ? styles.iconOnPhone : '', className]
    .filter(Boolean)
    .join(' ');

  return (
    <button type="button" className={classes} disabled={disabled || locked} title={note ?? title} {...rest}>
      {icon && <Icon name={icon} size={18} />}
      {iconOnPhone ? <span>{children}</span> : children}
    </button>
  );
}
