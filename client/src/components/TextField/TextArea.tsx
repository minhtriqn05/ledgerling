import type { ComponentProps, ReactNode } from 'react';
import Field from '../Form/Field.tsx';
import { useField } from '../Form/useField.ts';
import boxStyles from './InputBox.module.css';
import styles from './TextArea.module.css';

// A labelled box for a few lines of text. children go below it; any other prop goes to the <textarea>.
export default function TextArea({ id, name, label, children, ...rest }: ComponentProps<'textarea'> & { label: ReactNode }) {
  const { field, control } = useField(name, id);
  return (
    <Field {...field} label={label} below={children}>
      <textarea name={name} className={`${boxStyles.input} ${styles.area}`} {...control} {...rest} />
    </Field>
  );
}
