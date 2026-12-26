import { useEffect, useEffectEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../context/ToastContext.jsx';
import { needed } from '../../utils/codeLoading.js';
import { whenIdle } from '../../utils/whenIdle.js';

// A part of a page that is not on screen at first, like its dialogs (components/Dialog/lazyDialogs.jsx): its code comes once
// the browser has nothing better to do, or at once when the part is wanted. Until then there is nothing.
//   const Tour = lazyPart(() => import('../Tour/Tour.jsx'));
//   <Tour wanted onFail={closeTour} />
// When the code cannot be downloaded, the press that wanted it has failed, and not the page: a toast says why, and onFail()
// takes back that it is wanted, so the next press asks again.
// React's own lazy() would do, but React keeps what comes out of a <Suspense> back for up to 300 ms, and somebody has just
// pressed a button.
export function lazyPart(load) {
  let loaded = null;

  return function LazyPart({ wanted, onFail, ...props }) {
    const { t } = useTranslation();
    const toast = useToast();
    const [Part, setPart] = useState(() => loaded);

    const sayItFailed = useEffectEvent(() => {
      toast.error(t('errors.NETWORK'));
      onFail();
    });

    useEffect(() => {
      if (Part) return undefined;
      function show(module) {
        loaded = module.default;
        setPart(() => loaded);
      }
      if (!wanted) return whenIdle(() => load().then(show, () => {}));
      needed(load)().then(show, () => sayItFailed());
      return undefined;
    }, [Part, wanted]);

    return Part && <Part {...props} />;
  };
}
