import AmountInput from './AmountInput.jsx';
import Field from './Field.jsx';

// AmountInput with its label. children: what the amount means or a warning, below the box.
export default function AmountField({ id, label, children, ...input }) {
  return (
    <Field id={id} label={label}>
      <AmountInput id={id} {...input} />
      {children}
    </Field>
  );
}
