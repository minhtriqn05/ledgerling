import type { ReactNode } from 'react';
import SrOnly from '../SrOnly/SrOnly.tsx';
import FieldProblem from './FieldProblem.tsx';
import { problemId, useField } from './useField.ts';
import styles from './Form.module.css';

// A group of buttons or fields that answer one question (which category, which color). fieldset + legend give the group a
// name that screen readers announce. hideLabel: only they get it, where the page already says what the choice is about.
// name: the one the form uses in its `problems`; what is wrong stands below the group.
interface FieldGroupProps {
  name?: string;
  label: ReactNode;
  hideLabel?: boolean;
  children: ReactNode;
}

export default function FieldGroup({ name, label, hideLabel = false, children }: FieldGroupProps) {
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
