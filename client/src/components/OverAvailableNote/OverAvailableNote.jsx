import { useTranslation } from 'react-i18next';
import { formatVnd } from '../../utils/format.js';
import { overAvailable } from '../../utils/wallets.js';
import Icon from '../Icon.jsx';
import styles from './OverAvailableNote.module.css';

// Under the amount of money that leaves a wallet: says when it is more than what is available there. It only warns, the
// form can still be saved. amount is 0 while no money leaves the wallet. takenBefore: see overAvailable.
// The box with role="status" is always in the page, because screen readers read out a change inside a box they know.
export default function OverAvailableNote({ wallet, amount, takenBefore }) {
  const { t } = useTranslation();
  const result = overAvailable(wallet, amount, takenBefore);
  return (
    <div className={styles.region} role="status">
      {result && (
        <p className={styles.note}>
          <Icon name="alert" size={16} />
          <span>
            {t(result.belowZero ? 'wallets.over.empty' : 'wallets.over.saved', {
              over: formatVnd(result.over),
              wallet: wallet.name,
              available: formatVnd(result.available),
            })}
          </span>
        </p>
      )}
    </div>
  );
}
