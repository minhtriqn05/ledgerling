import type { ComponentProps, ReactNode } from 'react';
import AmountInput from './AmountInput.tsx';
import Field from './Field.tsx';
import { useField } from './useField.ts';

interface AmountFieldProps extends ComponentProps<typeof AmountInput> {
  label: ReactNode;
  children?: ReactNode;
}

// AmountInput with its label. children: what the amount means or a warning, below the box.
export default function AmountField({ name, label, children, ...input }: AmountFieldProps) {
  const { field, control } = useField(name);
  return (
    <Field {...field} label={label} below={children}>
      <AmountInput name={name} {...control} {...input} />
    </Field>
  );
}
