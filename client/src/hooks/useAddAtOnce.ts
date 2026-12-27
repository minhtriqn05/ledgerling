import { useTranslation } from 'react-i18next';
import { useToast } from '../context/ToastContext.tsx';
import { addedQuickly } from '../outbox/actions.ts';
import { formatVnd } from '../utils/format.ts';
import { overAvailable } from '../utils/wallets.ts';
import type { useSave } from './useSave.ts';

// Adds a transaction with one press, without a form: add(entry, message). save comes from useSave.
// One press leaves no time to warn that the wallet does not hold as much, so that is said after.
export function useAddAtOnce(save: ReturnType<typeof useSave>['save']) {
  const { t } = useTranslation();
  const toast = useToast();

  return (entry: Parameters<typeof addedQuickly>[0], message: string) => {
    const { category, wallet, amount } = entry;
    const result = category.type === 'expense' ? overAvailable(wallet, amount) : null;
    const { send, show } = addedQuickly(entry);
    save(async () => {
      const { waiting } = await send();
      toast.success(waiting ? t('outbox.kept') : message);
      if (!result) return;
      toast.warning(t('wallets.over.after', { wallet: wallet!.name, available: formatVnd(-result.over) }), { duration: 6000 });
    }, show);
  };
}
