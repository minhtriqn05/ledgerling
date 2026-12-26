import type { ReactNode } from 'react';
import SrOnly from '../SrOnly/SrOnly.tsx';
import FieldProblem from './FieldProblem.tsx';
import styles from './Form.module.css';

// A control (children) with its label above it. Under it stand what is wrong with it, and `below`: a hint, a warning.
// id and problem come from useField (useField.ts); a control outside a form only needs the id.
// hideLabel: only screen readers get the label, where the page already says what the box is for.
interface FieldProps {
  id: string;
  label: ReactNode;
  hideLabel?: boolean;
  problem?: string;
  below?: ReactNode;
  children: ReactNode;
}

export default function Field({ id, label, hideLabel = false, problem, below, children }: FieldProps) {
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
