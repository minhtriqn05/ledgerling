import type { ComponentType } from 'react';
import type { Dialogs as PageDialogs } from '../../hooks/useDialogs.ts';
import { lazyPart } from '../LazyPart/lazyPart.tsx';

// The dialogs of a page, whose code is a file of its own: it is wanted as soon as one of them is open.
//   const GoalDialogs = lazyDialogs(() => import('./goals/GoalDialogs.tsx'));
//   <GoalDialogs dialogs={dialogs} savings={savings} />       dialogs: from hooks/useDialogs.ts
export function lazyDialogs<Props extends { dialogs: PageDialogs }>(load: () => Promise<{ default: ComponentType<Props> }>) {
  const Dialogs = lazyPart(load);
  return function LazyDialogs({ dialogs, ...props }: Props & { wanted?: boolean }) {
    // Put together again, these are the props of the dialogs (wanted, when given, takes the place of the one before it)
    return <Dialogs wanted={dialogs.any} onFail={dialogs.closeAll} {...({ dialogs, ...props } as Props)} />;
  };
}
