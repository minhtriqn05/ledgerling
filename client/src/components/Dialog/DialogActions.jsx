import styles from './DialogActions.module.css';

// The row of buttons at the end of a dialog.
export default function DialogActions({ className = '', children }) {
  return <div className={`${styles.actions} ${className}`}>{children}</div>;
}
