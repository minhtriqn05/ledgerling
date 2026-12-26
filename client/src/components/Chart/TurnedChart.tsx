import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from '../../hooks/useMediaQuery.ts';
import IconButton from '../IconButton/IconButton.tsx';
import styles from './TurnedChart.module.css';

// A phone that lies on its side: wide, and too low for a chart with its card, its title and the bars of the app
const TURNED_PHONE = '(orientation: landscape) and (max-height: 500px) and (pointer: coarse)';

// Turning a phone shows this chart on the whole screen, and turning it back gives the page back. The X does the same for
// somebody who wants to read on with the phone on its side. The chart stays where it is in the page: the browser only draws
// it in front of everything (a popover). A browser that cannot do so leaves the page as it is.
export default function TurnedChart({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const turned = useMediaQuery(TURNED_PHONE);
  const [closed, setClosed] = useState(false);
  if (!turned && closed) setClosed(false);
  const full = turned && !closed;

  useLayoutEffect(() => {
    const box = ref.current;
    // Not from a card that is folded
    if (!full || !box?.showPopover || box.closest('[inert]')) return undefined;
    box.showPopover();
    return () => {
      if (box.matches(':popover-open')) box.hidePopover();
    };
  }, [full]);

  return (
    <div ref={ref} popover={full ? 'manual' : undefined} className={styles.box}>
      {full && (
        <div className={styles.header}>
          <strong>{title}</strong>
          <IconButton icon="x" label={t('common.close')} onClick={() => setClosed(true)} />
        </div>
      )}
      {children}
    </div>
  );
}
