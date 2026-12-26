import SrOnly from '../SrOnly/SrOnly.jsx';
import styles from './Form.module.css';

// A control with its label above it. id is the id of the control; anything else inside goes below it (a hint, a warning).
// hideLabel: only screen readers get the label, where the page already says what the box is for.
export default function Field({ id, label, hideLabel = false, children }) {
  return (
    <div className={styles.field}>
      {hideLabel ? (
        <SrOnly as="label" htmlFor={id}>
          {label}
        </SrOnly>
      ) : (
        <label className={styles.label} htmlFor={id}>
          {label}
        </label>
      )}
      {children}
    </div>
  );
}
