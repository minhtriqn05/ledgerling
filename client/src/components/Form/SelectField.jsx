import Select from '../Select/Select.jsx';
import Field from './Field.jsx';
import { useField } from './useField.js';

// The select with its label. The other props are those of Select; children go below it.
export default function SelectField({ name, label, children, ...select }) {
  const { field, control } = useField(name);
  return (
    <Field {...field} label={label} below={children}>
      <Select {...control} {...select} />
    </Field>
  );
}
