import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.ts';
import GlassObject from '../GlassObject/GlassObject.tsx';
import type { ObjectName } from '../GlassObject/objects.ts';
import PageTitle from '../PageTitle/PageTitle.tsx';
import SrOnly from '../SrOnly/SrOnly.tsx';
import styles from './PageHeader.module.css';

// So much of the scene stays under the edge of the paper
const UNDER_THE_PAPER = 40;

// Large letters make the head longer. The scene behind it (components/Scene) grows with it, so no empty strip shows over the paper.
function useHeadHeight(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!window.ResizeObserver) return undefined;
    const observer = new ResizeObserver(() => {
      const height = ref.current?.offsetHeight ?? 0;
      document.documentElement.style.setProperty('--head-height', `${height + UNDER_THE_PAPER}px`);
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [ref]);
}

interface PageHeaderProps {
  title: string;
  documentTitle?: string;
  object: ObjectName;
  lead?: ReactNode;
  tall?: boolean;
  subtitle?: ReactNode;
  subtitleReserve?: string;
  children?: ReactNode;
}

// The head of every signed-in page, on the scene: its words, and the glass thing that says what it is about.
// lead: the number the page leads with, and what belongs to it. The title is only for a screen reader then.
// The title also becomes the text of the browser tab, unless documentTitle names a part of the page.
// tall: the Dashboard, which shows more of the valley.
// subtitleReserve: while the data of the page loads, a text of about the size of what the subtitle will add (" · 10
//   transactions"). It is kept invisible after the subtitle, so nothing jumps when the real count arrives.
// children: what can be done here, below the words.
export default function PageHeader({ title, documentTitle, object, lead, tall = false, subtitle, subtitleReserve, children }: PageHeaderProps) {
  const ref = useRef<HTMLElement>(null);
  useDocumentTitle(documentTitle ?? title);
  useHeadHeight(ref);

  return (
    <header ref={ref} className={styles.head} data-tall={tall || undefined} data-lead={lead ? '' : undefined}>
      <div className={styles.words}>
        {lead ? <SrOnly as="h1">{title}</SrOnly> : <PageTitle>{title}</PageTitle>}
        {lead}
        {(subtitle || subtitleReserve) && (
          <p>
            {subtitle}
            {subtitleReserve && (
              <span className={styles.reserve} aria-hidden="true">
                {subtitleReserve}
              </span>
            )}
          </p>
        )}
        {children && <div className={styles.actions}>{children}</div>}
      </div>
      <GlassObject name={object} className={styles.object} />
    </header>
  );
}
