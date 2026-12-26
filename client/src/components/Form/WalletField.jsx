import SelectField from './SelectField.jsx';

// Which wallet the money goes in or out of. While there are no wallets (they load, or could not be loaded) the field is
// left out, and the server uses the default wallet.
export default function WalletField({ wallets, ...select }) {
  if (wallets.length === 0) return null;
  return <SelectField options={wallets.map((wallet) => ({ value: wallet._id, label: wallet.name }))} {...select} />;
}
