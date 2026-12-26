import { useEffect, useEffectEvent } from 'react';
import { getErrorMessage } from '../../api/client.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { finishDeletions } from '../../data/deletions.ts';

// Transactions that were deleted in a page that ended before the API heard of it are deleted when the app opens again
export function useLeftDeletions() {
  const toast = useToast();
  const report = useEffectEvent((error: unknown) => toast.error(getErrorMessage(error)));

  useEffect(() => finishDeletions((error) => report(error)), []);
}
