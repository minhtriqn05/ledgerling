import styles from './Form.module.css';

// Two fields side by side (the date and the note), below each other on a phone
export default function FieldRow({ children }) {
  return <div className={styles.row}>{children}</div>;
}
