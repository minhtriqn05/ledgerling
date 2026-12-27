import type { MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getPageReady } from '../../config/pages.ts';
import { carryOver, untilReplaced } from '../../utils/carryOver.ts';
import Button from '../../components/Button/Button.tsx';

const TITLE = '#main h1';

// The button next to the title of a card that opens the page with everything the card shows a part of. The title goes along to
// the top of that page. detail is 0 for a press with the keyboard, which never waits for a picture.
export default function ViewAllButton({ to }: { to: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  function open({ currentTarget, detail }: MouseEvent<HTMLButtonElement>) {
    const title = detail > 0 ? currentTarget.closest('[data-card]')?.querySelector('h2') : null;
    carryOver(title, TITLE, () => {
      const old = document.querySelector(TITLE);
      void navigate(to, { flushSync: Boolean(title) });
      return untilReplaced(TITLE, old);
    });
  }

  return (
    <Button variant="secondary" size="sm" onClick={open} onPointerEnter={() => getPageReady(to)}>
      {t('common.viewAll')}
    </Button>
  );
}
