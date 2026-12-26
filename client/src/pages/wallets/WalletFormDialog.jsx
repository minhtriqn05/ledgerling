import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createWallet, updateWallet } from '../../api/wallets.js';
import { seenVersion } from '../../api/versions.js';
import { savedIn } from '../../data/patch.js';
import { allWallets } from '../../data/queries.js';
import { useSave } from '../../hooks/useSave.js';
import { presetColors } from '../../utils/presetColors.js';
import { WALLET_TYPES } from '../../utils/wallets.js';
import AmountField from '../../components/Form/AmountField.jsx';
import ColorField from '../../components/Form/ColorField.jsx';
import FieldGroup from '../../components/Form/FieldGroup.jsx';
import FormDialog from '../../components/Form/FormDialog.jsx';
import Hint from '../../components/Form/Hint.jsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.jsx';
import TextField from '../../components/TextField/TextField.jsx';

// A new wallet has its starting balance and no history
const newWallet = (balance) => ({ archived: false, isDefault: false, balance, income: 0, expense: 0, transfersIn: 0, transfersOut: 0 });

// "New wallet" dialog, or "Edit wallet" when `wallet` is given. The page mounts it only while it is open.
// onSaved(wallet) receives the wallet returned by the API.
export default function WalletFormDialog({ wallet, onSaved, onClose }) {
  const { t } = useTranslation();
  const isEdit = Boolean(wallet);
  const [name, setName] = useState(wallet?.name ?? '');
  const [type, setType] = useState(wallet?.type ?? 'bank');
  const [initial, setInitial] = useState(wallet ? String(wallet.initialBalance) : ''); // digits only
  const [color, setColor] = useState(() => wallet?.color.toUpperCase() ?? presetColors()[0].hex);
  const { saving, away, save } = useSave(onSaved);

  function handleSubmit() {
    const initialBalance = Number(initial);
    const data = { name: name.trim(), type, color, initialBalance };
    const request = () => (isEdit ? updateWallet(wallet._id, { ...data, version: seenVersion(wallet) }) : createWallet(data));
    const { send, show } = savedIn(allWallets.key, { ...(wallet ?? newWallet(initialBalance)), ...data }, request);
    // Another starting balance changes the other numbers of a wallet with a history: only the API works those out
    const known = !isEdit || initialBalance === wallet.initialBalance;
    save(send, known ? show : undefined);
  }

  return (
    <FormDialog
      title={isEdit ? t('wallets.edit') : t('wallets.new')}
      saving={saving}
      away={away}
      problems={{ name: name.trim() ? '' : t('form.enterName') }}
      submitLabel={isEdit ? t('common.saveChanges') : t('wallets.save')}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <TextField
        name="name"
        label={t('common.name')}
        autoComplete="off"
        placeholder={t('wallets.namePlaceholder')}
        maxLength={30}
        data-autofocus
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <FieldGroup label={t('wallets.type.label')}>
        <SegmentedControl
          block
          label={t('wallets.type.label')}
          options={WALLET_TYPES.map((option) => ({ value: option.value, label: t(`wallets.type.${option.value}`) }))}
          value={type}
          onChange={setType}
          disabled={saving}
        />
      </FieldGroup>
      <AmountField label={t('wallets.initialBalance')} value={initial} onChange={setInitial}>
        <Hint>{isEdit && wallet.isDefault ? t('wallets.defaultHint') : t('wallets.initialHint')}</Hint>
      </AmountField>
      <ColorField value={color} onChange={setColor} disabled={saving} />
    </FormDialog>
  );
}
