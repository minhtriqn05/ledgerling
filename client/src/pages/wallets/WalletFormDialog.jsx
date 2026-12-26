import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createWallet, updateWallet } from '../../api/wallets.js';
import { useSave } from '../../hooks/useSave.js';
import { presetColors } from '../../utils/presetColors.js';
import { WALLET_TYPES } from '../../utils/wallets.js';
import AmountField from '../../components/Form/AmountField.jsx';
import ColorField from '../../components/Form/ColorField.jsx';
import FormDialog from '../../components/Form/FormDialog.jsx';
import Hint from '../../components/Form/Hint.jsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.jsx';
import TextField from '../../components/TextField/TextField.jsx';

// "New wallet" dialog, or "Edit wallet" when `wallet` is given. The page mounts it only while it is open.
// onSaved(wallet) receives the wallet returned by the API.
export default function WalletFormDialog({ wallet, onSaved, onClose }) {
  const { t } = useTranslation();
  const isEdit = Boolean(wallet);
  const [name, setName] = useState(wallet?.name ?? '');
  const [type, setType] = useState(wallet?.type ?? 'bank');
  const [initial, setInitial] = useState(wallet ? String(wallet.initialBalance) : ''); // digits only
  const [color, setColor] = useState(() => wallet?.color.toUpperCase() ?? presetColors()[0].hex);
  const { saving, error, setError, save } = useSave(onSaved);

  function handleSubmit() {
    if (!name.trim()) return setError(t('form.enterName'));

    const data = { name: name.trim(), type, color, initialBalance: Number(initial) };
    save(() => (isEdit ? updateWallet(wallet._id, data) : createWallet(data)));
  }

  return (
    <FormDialog
      title={isEdit ? t('wallets.edit') : t('wallets.new')}
      saving={saving}
      error={error}
      submitLabel={isEdit ? t('common.saveChanges') : t('wallets.save')}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <TextField
        id="wallet-name"
        label={t('common.name')}
        autoComplete="off"
        placeholder={t('wallets.namePlaceholder')}
        maxLength={30}
        data-autofocus
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <SegmentedControl
        block
        label={t('wallets.type.label')}
        options={WALLET_TYPES.map((option) => ({ value: option.value, label: t(`wallets.type.${option.value}`) }))}
        value={type}
        onChange={setType}
        disabled={saving}
      />
      <AmountField id="wallet-initial" label={t('wallets.initialBalance')} value={initial} onChange={setInitial} maxDigits={13}>
        <Hint>{isEdit && wallet.isDefault ? t('wallets.defaultHint') : t('wallets.initialHint')}</Hint>
      </AmountField>
      <ColorField value={color} onChange={setColor} disabled={saving} />
    </FormDialog>
  );
}
