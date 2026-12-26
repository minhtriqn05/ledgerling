import { Link } from 'react-router-dom';
import { Trans } from 'react-i18next';
import { isAboutDebt } from '../../utils/debtWords.ts';
import Hint from '../Form/Hint.tsx';

// Money that is lent or borrowed is no expense: where to write it down instead
export default function DebtHint({ note, onClose }: { note: string; onClose: () => void }) {
  if (!isAboutDebt(note)) return null;
  return (
    <Hint>
      <Trans i18nKey="transactions.debt.newDebt" components={{ a: <Link to="/debts" onClick={onClose} /> }} />
    </Hint>
  );
}
