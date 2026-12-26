import DatePicker from '../DatePicker/DatePicker.jsx';
import Field from './Field.jsx';

// The date picker with its label. The other props are those of DatePicker (value, onChange, min, max, clearable).
export default function DateField({ id, label, ...picker }) {
  return (
    <Field id={id} label={label}>
      <DatePicker id={id} {...picker} />
    </Field>
  );
}
