import { getErrorMessage } from '../api/client.ts';
import { useToast } from '../context/ToastContext.tsx';

// A change that needs no dialog: a switch, "mark as read", a card that is deleted.
//   const quickChange = useQuickChange();
//   const saved = await quickChange(() => showRead(id), () => markRead(id));
// It shows at once. When the API refuses, it is taken back and a toast says why. Resolves to whether it was saved.
export function useQuickChange() {
  const toast = useToast();

  return async function quickChange(show: () => () => void, request: () => Promise<unknown>) {
    const takeBack = show();
    try {
      await request();
      return true;
    } catch (err) {
      takeBack();
      toast.error(getErrorMessage(err));
      return false;
    }
  };
}
