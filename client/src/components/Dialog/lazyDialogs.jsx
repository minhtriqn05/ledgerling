import { lazyPart } from '../LazyPart/lazyPart.jsx';

// The dialogs of a page, whose code is a file of its own: it is wanted as soon as one of them is open.
//   const GoalDialogs = lazyDialogs(() => import('./goals/GoalDialogs.jsx'));
//   <GoalDialogs dialogs={dialogs} savings={savings} />       dialogs: from hooks/useDialogs.js
export function lazyDialogs(load) {
  const Dialogs = lazyPart(load);
  return function LazyDialogs({ dialogs, ...props }) {
    return <Dialogs wanted={dialogs.any} onFail={dialogs.closeAll} dialogs={dialogs} {...props} />;
  };
}
