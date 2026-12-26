import DatePicker from '../DatePicker/DatePicker.jsx';
import Field from './Field.jsx';
import { useField } from './useField.js';

// The date picker with its label. The other props are those of DatePicker (value, onChange, min, max, clearable).
export default function DateField({ name, label, ...picker }) {
  const { field, control } = useField(name);
  return (
    <Field {...field} label={label}>
      <DatePicker {...control} {...picker} />
    </Field>
  );
}
