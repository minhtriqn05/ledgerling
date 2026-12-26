import Select from '../Select/Select.jsx';
import Field from './Field.jsx';

// The select with its label. The other props are those of Select; children go below it.
export default function SelectField({ id, label, children, ...select }) {
  return (
    <Field id={id} label={label}>
      <Select id={id} {...select} />
      {children}
    </Field>
  );
}
