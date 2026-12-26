import type { ReactNode } from 'react';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.ts';
import Aurora from '../Aurora/Aurora.tsx';
import Icon, { type IconName } from '../Icon.tsx';
import PageTitle from '../PageTitle/PageTitle.tsx';
import Scene from '../Scene/Scene.tsx';
import styles from './PageHeader.module.css';

// Top of every signed-in page: the one dark, softly lit hero of the page, in both themes (data-tone="noir").
// icon: a name from components/Icon.tsx, shown in a large glass tile.
// scene: the rice terraces under the light of this hour in the place of the soft light, for the Dashboard. The title is small
//   then: the number on the picture leads.
// eyebrow: a small line above the title.
// The title and subtitle are on the left, the page's main actions (children) on the right.
// stats: the numbers the page leads with, in a row under the title.
// The title also becomes the text of the browser tab, unless documentTitle names a part of the page.
// subtitleReserve: while the data of the page loads, a text of about the size of what the subtitle will add (" · 10
//   transactions"). It is kept invisible after the subtitle, so the header has its final size from the first frame and
//   nothing jumps when the real count arrives (the buttons used to move to a new line then, in some languages).
interface PageHeaderProps {
  title: string;
  subtitle?: ReactNode;
  subtitleReserve?: string;
  eyebrow?: ReactNode;
  icon?: IconName;
  scene?: boolean;
  stats?: ReactNode;
  documentTitle?: string;
  children?: ReactNode;
}

export default function PageHeader(props: PageHeaderProps) {
  const { title, subtitle, subtitleReserve, eyebrow, icon, scene = false, stats, documentTitle, children } = props;
  useDocumentTitle(documentTitle ?? title);

  return (
    <header className={`${styles.header} ${scene ? styles.scenic : ''}`} data-tone="noir">
      {scene ? <Scene /> : <Aurora />}
      <div className={styles.top}>
        <div className={styles.heading}>
          {icon && (
            <span className={styles.tile} aria-hidden="true">
              <Icon name={icon} size={26} />
            </span>
          )}
          <div className={styles.titles}>
            {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
            <PageTitle>{title}</PageTitle>
            {(subtitle || subtitleReserve) && (
              <p className={styles.subtitle}>
                {subtitle}
                {subtitleReserve && (
                  <span className={styles.reserve} aria-hidden="true">
                    {subtitleReserve}
                  </span>
                )}
              </p>
            )}
          </div>
        </div>
        {children && <div className={styles.actions}>{children}</div>}
      </div>
      {stats && <div className={styles.stats}>{stats}</div>}
    </header>
  );
}
