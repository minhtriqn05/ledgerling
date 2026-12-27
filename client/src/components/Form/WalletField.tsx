import type { Wallet } from '../../api/types.ts';
import SelectField, { type SelectFieldProps } from './SelectField.tsx';

interface WalletFieldProps extends Omit<SelectFieldProps<string>, 'options'> {
  wallets: Pick<Wallet, '_id' | 'name'>[];
}

// Which wallet the money goes in or out of. While there are no wallets (they load, or could not be loaded) the field is
// left out, and the server uses the default wallet.
export default function WalletField({ wallets, ...select }: WalletFieldProps) {
  if (wallets.length === 0) return null;
  return <SelectField options={wallets.map((wallet) => ({ value: wallet._id, label: wallet.name }))} {...select} />;
}
