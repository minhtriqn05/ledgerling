import type { ComponentProps, ReactNode } from 'react';
import DatePicker from '../DatePicker/DatePicker.tsx';
import Field from './Field.tsx';
import { useField } from './useField.ts';

interface DateFieldProps extends ComponentProps<typeof DatePicker> {
  name?: string;
  label: ReactNode;
}

// The date picker with its label. The other props are those of DatePicker (value, onChange, min, max, clearable).
export default function DateField({ name, label, ...picker }: DateFieldProps) {
  const { field, control } = useField(name);
  return (
    <Field {...field} label={label}>
      <DatePicker {...control} {...picker} />
    </Field>
  );
}
