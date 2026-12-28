import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Wallet } from '../../api/types.ts';
import { createWallet, updateWallet } from '../../api/wallets.ts';
import { seenVersion } from '../../api/versions.ts';
import { savedIn } from '../../data/patch.ts';
import { allWallets } from '../../data/queries.ts';
import { useSave } from '../../hooks/useSave.ts';
import { presetColors } from '../../utils/presetColors.ts';
import { formatSignedVnd } from '../../utils/format.ts';
import { WALLET_TYPES, walletFlow } from '../../utils/wallets.ts';
import Facts, { Fact } from '../../components/Facts/Facts.tsx';
import AmountField from '../../components/Form/AmountField.tsx';
import ColorField from '../../components/Form/ColorField.tsx';
import FieldGroup from '../../components/Form/FieldGroup.tsx';
import FormDialog from '../../components/Form/FormDialog.tsx';
import Hint from '../../components/Form/Hint.tsx';
import MoreDetails from '../../components/Form/MoreDetails.tsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.tsx';
import TextField from '../../components/TextField/TextField.tsx';

// A new wallet has its starting balance and no history
const newWallet = (balance: number) => {
  return { archived: false, isDefault: false, balance, income: 0, expense: 0, transfersIn: 0, transfersOut: 0 };
};

// How its balance came about, next to the one number of it that can be changed
function Flow({ wallet }: { wallet: Wallet }) {
  const { t } = useTranslation();
  const { cameIn, wentOut } = walletFlow(wallet);
  return (
    <Facts>
      <Fact name={t('wallets.cameIn')}>{formatSignedVnd(cameIn, 'income')}</Fact>
      <Fact name={t('wallets.wentOut')}>{formatSignedVnd(wentOut, 'expense')}</Fact>
    </Facts>
  );
}

interface WalletFormDialogProps {
  wallet: Wallet | null | undefined;
  onSaved: (wallet: Wallet) => void;
  onClose: () => void;
}

// "New wallet" dialog, or "Edit wallet" when `wallet` is given. The page mounts it only while it is open.
// onSaved(wallet) receives the wallet returned by the API.
export default function WalletFormDialog({ wallet, onSaved, onClose }: WalletFormDialogProps) {
  const { t } = useTranslation();
  const isEdit = Boolean(wallet);
  const [name, setName] = useState(wallet?.name ?? '');
  const [type, setType] = useState(wallet?.type ?? 'bank');
  const [initial, setInitial] = useState(wallet ? String(wallet.initialBalance) : ''); // digits only
  const [color, setColor] = useState(() => wallet?.color.toUpperCase() ?? presetColors()[0]!.hex);
  const { saving, away, save } = useSave(onSaved);

  function handleSubmit() {
    const initialBalance = Number(initial);
    const data = { name: name.trim(), type, color, initialBalance };
    // isEdit says that there is a wallet
    const request = () => (isEdit ? updateWallet(wallet!._id, { ...data, version: seenVersion(wallet!) }) : createWallet(data));
    const { send, show } = savedIn(allWallets.key, { ...(wallet ?? newWallet(initialBalance)), ...data }, request);
    // Another starting balance changes the other numbers of a wallet with a history: only the API works those out
    const known = !isEdit || initialBalance === wallet!.initialBalance;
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
        <Hint>{t('wallets.initialHint')}</Hint>
        {isEdit && wallet!.isDefault && <Hint>{t('wallets.defaultHint')}</Hint>}
      </AmountField>
      {wallet && <Flow wallet={wallet} />}
      <MoreDetails>
        <ColorField value={color} onChange={setColor} disabled={saving} />
      </MoreDetails>
    </FormDialog>
  );
}
