import type { ReactNode } from 'react';
import Select, { type SelectProps } from '../Select/Select.tsx';
import Field from './Field.tsx';
import { useField } from './useField.ts';

export interface SelectFieldProps<Value extends string> extends Omit<SelectProps<Value>, 'label'> {
  name?: string;
  label: ReactNode;
  children?: ReactNode;
}

// The select with its label. The other props are those of Select; children go below it.
export default function SelectField<Value extends string>({ name, label, children, ...select }: SelectFieldProps<Value>) {
  const { field, control } = useField(name);
  return (
    <Field {...field} label={label} below={children}>
      <Select {...control} {...select} />
    </Field>
  );
}
