import type { MouseEvent, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getPageReady } from '../../config/pages.ts';
import { carryOver, LONGEST_WAIT_MS, untilReplaced } from '../../utils/carryOver.ts';
import { within } from '../../utils/within.ts';
import Button from '../../components/Button/Button.tsx';

const TITLE = '#main h1';
// The title of these pages is only for a screen reader: their head begins with the month, or with the words over its number
const FIRST_WORDS = '#main header p';

// The button next to the title of a part that opens the page with everything the part shows a piece of. The title goes along to
// the top of that page. detail is 0 for a press with the keyboard, which never waits for a picture.
export default function ViewAllButton({ to, children }: { to: string; children?: ReactNode }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  function open({ currentTarget, detail }: MouseEvent<HTMLButtonElement>) {
    const title = detail > 0 ? currentTarget.closest('[data-section]')?.querySelector('h2') : null;
    carryOver(title, FIRST_WORDS, async (carried) => {
      // A finger gives no sign before it presses. A page without its code would show that it is loading, and React keeps that for 300 ms.
      if (carried) await within(LONGEST_WAIT_MS, Promise.resolve(getPageReady(to)));
      const old = document.querySelector(TITLE);
      void navigate(to, { flushSync: carried });
      if (carried) await untilReplaced(TITLE, old);
    });
  }

  return (
    <Button variant="secondary" size="sm" onClick={open} onPointerEnter={() => getPageReady(to)}>
      {children ?? t('common.viewAll')}
    </Button>
  );
}
