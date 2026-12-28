import { useState } from 'react';
import DatePicker from '../../components/DatePicker/DatePicker.tsx';
import AmountInput from '../../components/Form/AmountInput.tsx';
import Field from '../../components/Form/Field.tsx';
import TagInput from '../../components/TagInput/TagInput.tsx';
import TextField from '../../components/TextField/TextField.tsx';
import { todayInput } from '../../utils/vnDate.ts';
import Row from './Row.tsx';

export default function Fields() {
  const [amount, setAmount] = useState('45000');
  const [day, setDay] = useState(todayInput);
  const [tags, setTags] = useState(['dalat', 'cafe']);

  return (
    <>
      <Row name="Text">
        <TextField name="show-note" label="Note" defaultValue="Bún bò Huế" />
        <TextField name="show-empty" label="With a hint" placeholder="Rent, coffee, books" />
        <TextField name="show-password" label="Password" type="password" defaultValue="secret123" autoComplete="off" />
        <TextField name="show-locked" label="Locked" defaultValue="Mai" disabled />
      </Row>
      <Row name="Amount">
        <AmountInput aria-label="Amount" value={amount} onChange={setAmount} />
      </Row>
      <Row name="Day and tags">
        <Field id="show-day" label="Day">
          <DatePicker id="show-day" value={day} onChange={setDay} clearable />
        </Field>
        <Field id="show-tags" label="Tags">
          <TagInput id="show-tags" value={tags} onChange={setTags} />
        </Field>
      </Row>
    </>
  );
}
