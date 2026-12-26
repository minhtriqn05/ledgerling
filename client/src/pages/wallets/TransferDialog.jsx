import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createTransfer } from '../../api/wallets.js';
import { useSave } from '../../hooks/useSave.js';
import { formatVnd } from '../../utils/format.js';
import { fromDateInput, todayInput } from '../../utils/vnDate.js';
import AmountField from '../../components/Form/AmountField.jsx';
import DateField from '../../components/Form/DateField.jsx';
import FieldRow from '../../components/Form/FieldRow.jsx';
import FormDialog from '../../components/Form/FormDialog.jsx';
import Hint from '../../components/Form/Hint.jsx';
import NoteField from '../../components/Form/NoteField.jsx';
import SelectField from '../../components/Form/SelectField.jsx';
import OverAvailableNote from '../../components/OverAvailableNote/OverAvailableNote.jsx';

// "Transfer money": moves money from one wallet to another. wallets: the wallets that take money (at least two).
// The page mounts it only while it is open. onSaved(transfer) receives the transfer returned by the API.
export default function TransferDialog({ wallets, onSaved, onClose }) {
  const { t } = useTranslation();
  // The list follows other devices, so it can have fewer than two wallets by now
  const [fromId, setFromId] = useState(wallets[0]?._id ?? '');
  const [toId, setToId] = useState(wallets[1]?._id ?? '');
  const [amount, setAmount] = useState(''); // digits only
  const [date, setDate] = useState(todayInput());
  const [note, setNote] = useState('');
  const { saving, error, setError, save } = useSave(onSaved);

  // The balance stands next to each name, so the choice shows how much is there
  const options = wallets.map((wallet) => ({ value: wallet._id, label: wallet.name, hint: formatVnd(wallet.balance) }));
  const from = wallets.find((wallet) => wallet._id === fromId);

  function handleSubmit() {
    // Basic checks first; the server validates again.
    if (!toId || fromId === toId) return setError(t('wallets.transfer.chooseTwo'));
    if (!Number(amount)) return setError(t('form.enterAmount'));

    const data = { fromWalletId: fromId, toWalletId: toId, amount: Number(amount), date: fromDateInput(date), note: note.trim() };
    save(() => createTransfer(data));
  }

  return (
    <FormDialog
      title={t('wallets.transfer.title')}
      saving={saving}
      error={error}
      submitLabel={t('wallets.transfer.save')}
      submitIcon="transfer"
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <FieldRow>
        <SelectField
          id="transfer-from"
          label={t('wallets.transfer.from')}
          value={fromId}
          options={options}
          onChange={setFromId}
          disabled={saving}
        />
        <SelectField
          id="transfer-to"
          label={t('wallets.transfer.to')}
          value={toId}
          options={options}
          onChange={setToId}
          disabled={saving}
        />
      </FieldRow>
      <AmountField id="transfer-amount" label={t('common.amount')} data-autofocus value={amount} onChange={setAmount}>
        <OverAvailableNote wallet={from} amount={fromId === toId ? 0 : Number(amount)} />
      </AmountField>
      <FieldRow>
        <DateField id="transfer-date" label={t('common.date')} value={date} onChange={setDate} disabled={saving} />
        <NoteField id="transfer-note" value={note} onChange={setNote} />
      </FieldRow>
      <Hint>{t('wallets.transfer.notCounted')}</Hint>
    </FormDialog>
  );
}
