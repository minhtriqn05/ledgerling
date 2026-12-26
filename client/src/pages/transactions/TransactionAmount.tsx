import type { ComponentProps } from 'react';
import type { Transaction } from '../../api/types.ts';
import { amountTone, formatTransactionAmount } from '../../utils/transactionKinds.ts';
import Amount from '../../components/Amount/Amount.tsx';

interface TransactionAmountProps extends Omit<ComponentProps<typeof Amount>, 'tone' | 'children'> {
  transaction: Pick<Transaction, 'type' | 'debtKind' | 'amount' | 'currency'>;
}

// The amount of a transaction in a list. as and className go to Amount.
export default function TransactionAmount({ transaction, ...rest }: TransactionAmountProps) {
  return (
    <Amount tone={amountTone(transaction)} {...rest}>
      {formatTransactionAmount(transaction)}
    </Amount>
  );
}
