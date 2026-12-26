import SrOnly from '../SrOnly/SrOnly.jsx';
import FieldProblem from './FieldProblem.jsx';
import { problemId, useField } from './useField.js';
import styles from './Form.module.css';

// A group of buttons or fields that answer one question (which category, which color). fieldset + legend give the group a
// name that screen readers announce. hideLabel: only they get it, where the page already says what the choice is about.
// name: the one the form uses in its `problems`; what is wrong stands below the group.
export default function FieldGroup({ name, label, hideLabel = false, children }) {
  const { field } = useField(name);
  const { id, problem } = field;
  return (
    <fieldset
      className={problem ? `${styles.fieldset} ${styles.wrong}` : styles.fieldset}
      aria-describedby={problem ? problemId(id) : undefined}
      data-wrong={problem ? '' : undefined}
    >
      {hideLabel ? <SrOnly as="legend">{label}</SrOnly> : <legend className={styles.label}>{label}</legend>}
      {children}
      {problem && <FieldProblem fieldId={id}>{problem}</FieldProblem>}
    </fieldset>
  );
}
