import { useEffect, useEffectEvent } from 'react';
import { getErrorMessage } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { finishDeletions } from '../../data/deletions.js';

// Transactions that were deleted in a page that ended before the API heard of it are deleted when the app opens again
export function useLeftDeletions() {
  const toast = useToast();
  const report = useEffectEvent((error) => toast.error(getErrorMessage(error)));

  useEffect(() => finishDeletions((error) => report(error)), []);
}
