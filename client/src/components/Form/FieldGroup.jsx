import SrOnly from '../SrOnly/SrOnly.jsx';
import styles from './Form.module.css';

// A group of buttons or fields that answer one question (which category, which color). fieldset + legend give the group a
// name that screen readers announce. hideLabel: only they get it, where the page already says what the choice is about.
export default function FieldGroup({ label, hideLabel = false, children }) {
  return (
    <fieldset className={styles.fieldset}>
      {hideLabel ? <SrOnly as="legend">{label}</SrOnly> : <legend className={styles.label}>{label}</legend>}
      {children}
    </fieldset>
  );
}
