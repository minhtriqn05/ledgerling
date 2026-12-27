import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TextField from '../TextField/TextField.tsx';
import DateField from './DateField.tsx';
import FieldGroup from './FieldGroup.tsx';
import Form from './Form.tsx';
import SelectField from './SelectField.tsx';

const onSave = vi.fn();

const KINDS = [
  { value: '', label: 'Choose a kind' },
  { value: 'cash', label: 'Cash' },
];

// The order of `problems` is not the one of the fields
function WalletForm() {
  const [fields, setFields] = useState({ name: '', kind: '', color: '' });
  const change = (part) => setFields((before) => ({ ...before, ...part }));
  const problems = {
    color: fields.color ? '' : 'Choose a color.',
    kind: fields.kind ? '' : 'Choose the kind.',
    name: fields.name.trim() ? '' : 'Enter a name.',
  };

  function save() {
    onSave(fields);
    change({ name: '', kind: '', color: '' });
  }

  return (
    <Form problems={problems} onSubmit={save}>
      <TextField name="name" label="Name" value={fields.name} onChange={(event) => change({ name: event.target.value })}>
        <p>At most 30 letters</p>
      </TextField>
      <SelectField name="kind" label="Kind" options={KINDS} value={fields.kind} onChange={(kind) => change({ kind })} />
      <FieldGroup name="color" label="Color">
        <button type="button" onClick={() => change({ color: 'mint' })}>
          Mint
        </button>
      </FieldGroup>
      <button type="submit">Save</button>
    </Form>
  );
}

const name = () => screen.getByRole('textbox', { name: 'Name' });
const kind = () => screen.getByRole('combobox', { name: 'Kind' });
const color = () => screen.getByRole('group', { name: 'Color' });
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }));

beforeEach(() => {
  onSave.mockReset();
});

describe('Form', () => {
  it('says nothing before somebody tries to send it', async () => {
    render(<WalletForm />);
    await userEvent.type(name(), 'a{Backspace}');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(name()).not.toHaveAttribute('aria-invalid');
  });

  it('then says at every wrong field what is missing, goes to the first one, and sends nothing', async () => {
    render(<WalletForm />);
    await save();
    expect(onSave).not.toHaveBeenCalled();

    expect(name()).toBeInvalid();
    expect(name()).toHaveAccessibleDescription('Enter a name.');
    expect(kind()).toHaveAccessibleDescription('Choose the kind.');
    expect(color()).toHaveAccessibleDescription('Choose a color.');
    expect(name()).toHaveFocus();
  });

  it('puts the message right under the box, above the hint', async () => {
    render(<WalletForm />);
    await save();
    const hint = screen.getByText('At most 30 letters');
    expect(hint.compareDocumentPosition(screen.getByText('Enter a name.'))).toBe(Node.DOCUMENT_POSITION_PRECEDING);
  });

  it('takes a message away as soon as its field is right, and leaves the others', async () => {
    render(<WalletForm />);
    await save();
    await userEvent.type(name(), 'Cash');
    expect(name()).toBeValid();
    expect(screen.queryByText('Enter a name.')).not.toBeInTheDocument();
    expect(kind()).toHaveAccessibleDescription('Choose the kind.');

    await save();
    expect(kind()).toHaveFocus();
  });

  it('sends the form when nothing is wrong, and does not call it wrong when it is empty again', async () => {
    render(<WalletForm />);
    await save();
    await userEvent.type(name(), 'Cash');
    await userEvent.click(kind());
    await userEvent.click(screen.getByRole('option', { name: 'Cash' }));
    await userEvent.click(screen.getByRole('button', { name: 'Mint' }));
    await save();

    expect(onSave).toHaveBeenCalledWith({ name: 'Cash', kind: 'cash', color: 'mint' });
    expect(name()).toHaveValue('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('gives a date its message without calling the button invalid, which a button cannot be', async () => {
    render(
      <Form problems={{ due: 'Choose a later day.' }} onSubmit={onSave}>
        <DateField name="due" label="Due date" value="2026-12-10" onChange={() => {}} />
        <button type="submit">Save</button>
      </Form>
    );
    await save();
    const due = screen.getByRole('button', { name: 'Due date' });
    expect(due).toHaveAccessibleDescription('Choose a later day.');
    expect(due).not.toHaveAttribute('aria-invalid');
    expect(due).toHaveFocus();
  });
});
