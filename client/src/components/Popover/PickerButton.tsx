import type { ComponentProps } from 'react';
import styles from './PickerButton.module.css';

// The closed box of a control that opens a Popover under it (Select, DatePicker). It looks like the text inputs.
// open: the panel is on screen. What is chosen is also in data-value, where the browser tests read it.
export default function PickerButton({ value, open, className = '', ...rest }: ComponentProps<'button'> & { open: boolean }) {
  return <button type="button" className={`${styles.button} ${className}`} aria-expanded={open} value={value} data-value={value} {...rest} />;
}
