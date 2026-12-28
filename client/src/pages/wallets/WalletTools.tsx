import { useTranslation } from 'react-i18next';
import type { Wallet } from '../../api/types.ts';
import CardTools, { type Tool } from '../../components/CardTools/CardTools.tsx';

interface WalletToolsProps {
  wallet: Wallet;
  onEdit: () => void;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
}

// What can be done with a wallet, behind the three dots of its card and a right click on it. The default wallet cannot be archived
// or deleted, so those are not there. An archived wallet can only come back.
export default function WalletTools({ wallet, onEdit, onArchive, onRestore, onDelete }: WalletToolsProps) {
  const { t } = useTranslation();
  const moveAway: Tool = wallet.archived
    ? { icon: 'repeat', text: t('wallets.restore'), needsNetwork: true, onClick: onRestore }
    : { icon: 'archive', text: t('wallets.archive'), needsNetwork: true, onClick: onArchive };
  return (
    <CardTools
      button
      name={wallet.name}
      tools={[
        { icon: 'edit', text: t('common.edit'), needsNetwork: true, onClick: onEdit },
        !wallet.isDefault && moveAway,
        !wallet.isDefault && { icon: 'trash', text: t('common.delete'), danger: true, needsNetwork: true, onClick: onDelete },
      ]}
    />
  );
}
