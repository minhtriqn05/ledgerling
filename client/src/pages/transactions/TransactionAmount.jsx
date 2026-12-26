import { amountTone, formatTransactionAmount } from '../../utils/transactionKinds.js';
import Amount from '../../components/Amount/Amount.jsx';

// The amount of a transaction in a list. as and className go to Amount.
export default function TransactionAmount({ transaction, ...rest }) {
  return (
    <Amount tone={amountTone(transaction)} {...rest}>
      {formatTransactionAmount(transaction)}
    </Amount>
  );
}
