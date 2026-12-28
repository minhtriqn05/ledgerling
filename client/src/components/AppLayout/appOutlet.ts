import { useOutletContext } from 'react-router-dom';
import type { Transaction } from '../../api/types.ts';
import type { OnShow } from '../Entry/entryRequests.ts';
import type { EntryOptions } from '../Entry/useEntry.ts';

// What the layout lends to the page that is open
export interface AppOutlet {
  // The sheet where money is written down, and the one that shows a transaction. onShow: see entryRequests.ts
  openEntry: (options?: EntryOptions) => void;
  openDetails: (transaction: Transaction, onShow?: OnShow) => void;
  openAvatar: () => void;
  openShortcuts: () => void;
  startTour: () => void;
}

export const useAppOutlet = () => useOutletContext<AppOutlet>();
