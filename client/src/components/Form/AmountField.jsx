import AmountInput from './AmountInput.jsx';
import Field from './Field.jsx';
import { useField } from './useField.js';

// AmountInput with its label. children: what the amount means or a warning, below the box.
export default function AmountField({ name, label, children, ...input }) {
  const { field, control } = useField(name);
  return (
    <Field {...field} label={label} below={children}>
      <AmountInput name={name} {...control} {...input} />
    </Field>
  );
}
