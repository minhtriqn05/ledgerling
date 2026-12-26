import type { ComponentProps } from 'react';
import { useOfflineLock } from '../../hooks/useOnline.ts';
import styles from './Switch.module.css';

interface SwitchProps extends Omit<ComponentProps<'button'>, 'onChange'> {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

// On or off, saved as soon as it is pressed (a form has a checkbox instead: it is saved with its button). So it is locked
// while offline. onChange(checked) gets the new state. Any other prop (aria-label, aria-labelledby...) goes to the <button>.
export default function Switch({ checked, onChange, ...rest }: SwitchProps) {
  const { locked, note } = useOfflineLock();
  return (
    <button
      type="button"
      role="switch"
      className={styles.switch}
      aria-checked={checked}
      disabled={locked}
      title={note}
      onClick={() => onChange(!checked)}
      {...rest}
    >
      <span className={styles.knob} />
    </button>
  );
}
