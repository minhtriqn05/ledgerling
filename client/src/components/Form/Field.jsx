import SrOnly from '../SrOnly/SrOnly.jsx';
import FieldProblem from './FieldProblem.jsx';
import styles from './Form.module.css';

// A control (children) with its label above it. Under it stand what is wrong with it, and `below`: a hint, a warning.
// id and problem come from useField (useField.js); a control outside a form only needs the id.
// hideLabel: only screen readers get the label, where the page already says what the box is for.
export default function Field({ id, label, hideLabel = false, problem, below, children }) {
  return (
    <div className={problem ? `${styles.field} ${styles.wrong}` : styles.field} data-wrong={problem ? '' : undefined}>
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
      {problem && <FieldProblem fieldId={id}>{problem}</FieldProblem>}
      {below}
    </div>
  );
}
