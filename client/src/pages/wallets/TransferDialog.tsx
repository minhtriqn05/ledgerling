import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Transfer, Wallet } from '../../api/types.ts';
import { createTransfer } from '../../api/wallets.ts';
import { useSave } from '../../hooks/useSave.ts';
import { formatVnd } from '../../utils/format.ts';
import { fromDateInput, todayInput } from '../../utils/vnDate.ts';
import AmountField from '../../components/Form/AmountField.tsx';
import DateField from '../../components/Form/DateField.tsx';
import FieldRow from '../../components/Form/FieldRow.tsx';
import FormDialog from '../../components/Form/FormDialog.tsx';
import Hint from '../../components/Form/Hint.tsx';
import NoteField from '../../components/Form/NoteField.tsx';
import SelectField from '../../components/Form/SelectField.tsx';
import OverAvailableNote from '../../components/OverAvailableNote/OverAvailableNote.tsx';

interface TransferDialogProps {
  wallets: Wallet[];
  onSaved: (transfer: Transfer) => void;
  onClose: () => void;
}

// "Transfer money": moves money from one wallet to another. wallets: the wallets that take money (at least two).
// The page mounts it only while it is open. onSaved(transfer) receives the transfer returned by the API.
export default function TransferDialog({ wallets, onSaved, onClose }: TransferDialogProps) {
  const { t } = useTranslation();
  // The list follows other devices, so it can have fewer than two wallets by now
  const [fromId, setFromId] = useState(wallets[0]?._id ?? '');
  const [toId, setToId] = useState(wallets[1]?._id ?? '');
  const [amount, setAmount] = useState(''); // digits only
  const [date, setDate] = useState(todayInput());
  const [note, setNote] = useState('');
  const { saving, save } = useSave(onSaved);

  // The balance stands next to each name, so the choice shows how much is there
  const options = wallets.map((wallet) => ({ value: wallet._id, label: wallet.name, hint: formatVnd(wallet.balance) }));
  const from = wallets.find((wallet) => wallet._id === fromId);
  const problems = {
    toId: !toId || fromId === toId ? t('wallets.transfer.chooseTwo') : '',
    amount: Number(amount) ? '' : t('form.enterAmount'),
  };

  function handleSubmit() {
    const data = { fromWalletId: fromId, toWalletId: toId, amount: Number(amount), date: fromDateInput(date), note: note.trim() };
    save(() => createTransfer(data));
  }

  return (
    <FormDialog
      title={t('wallets.transfer.title')}
      saving={saving}
      problems={problems}
      submitLabel={t('wallets.transfer.save')}
      submitIcon="transfer"
      whyNetwork={t('offline.transferWhy')}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <FieldRow>
        <SelectField
          label={t('wallets.transfer.from')}
          value={fromId}
          options={options}
          onChange={setFromId}
          disabled={saving}
        />
        <SelectField
          name="toId"
          label={t('wallets.transfer.to')}
          value={toId}
          options={options}
          onChange={setToId}
          disabled={saving}
        />
      </FieldRow>
      <AmountField name="amount" label={t('common.amount')} data-autofocus value={amount} onChange={setAmount}>
        <OverAvailableNote wallet={from} amount={fromId === toId ? 0 : Number(amount)} />
      </AmountField>
      <FieldRow>
        <DateField label={t('common.date')} value={date} onChange={setDate} disabled={saving} />
        <NoteField value={note} onChange={setNote} />
      </FieldRow>
      <Hint>{t('wallets.transfer.notCounted')}</Hint>
    </FormDialog>
  );
}
