import type { ReactNode } from 'react';
import Icon from '../Icon.tsx';
import { problemId } from './useField.ts';
import styles from './Form.module.css';

// What is wrong with a field, right below it. role="alert" makes screen readers read it out as soon as it appears: the focus
// may have been in the field already.
export default function FieldProblem({ fieldId, children }: { fieldId: string; children: ReactNode }) {
  return (
    <p id={problemId(fieldId)} className={styles.problem} role="alert">
      <Icon name="alert" size={16} />
      <span>{children}</span>
    </p>
  );
}
