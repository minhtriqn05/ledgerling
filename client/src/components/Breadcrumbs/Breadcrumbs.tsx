import type { MouseEvent } from 'react';
import { Link, useInRouterContext, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { buildTrail } from '../../config/breadcrumbs.ts';
import { useCurrentBreadcrumbDetail } from '../../context/BreadcrumbContext.tsx';
import Icon from '../Icon.tsx';
import styles from './Breadcrumbs.module.css';

// "Home / Reports / Monthly": where the visitor is, and a link to every level above. Home is an icon that goes to the
// landing page. The trail is made from the address and the route configuration (config/breadcrumbs.ts), so no page writes its own.
// A screen reader gets a navigation landmark named "Breadcrumb", and the current level is marked aria-current="page".
// On a phone the Home icon and the level above are shown, as "Home ‹ Reports" (the same links, the others are hidden with CSS).
export default function Breadcrumbs() {
  // A component test may render a part of a page without a router: then there is no address to read
  if (!useInRouterContext()) return null;
  return <Trail />;
}

function Trail() {
  const { t } = useTranslation();
  const location = useLocation();
  const detail = useCurrentBreadcrumbDetail();
  const trail = buildTrail(location, detail);
  if (trail.length === 0) return null;

  return (
    <nav aria-label={t('breadcrumb.label')} className={styles.nav}>
      <ol className={styles.list}>
        {trail.map(({ labelKey, to, home, view, onBack }, index) => {
          const isLast = index === trail.length - 1;
          const label = t(labelKey);

          return (
            <li key={`${index}-${labelKey}`} className={styles.item} data-view={view || undefined}>
              {isLast ? (
                <span className={styles.current} aria-current="page">
                  {label}
                </span>
              ) : (
                <>
                  {/* Every level but the last has an address */}
                  {home ? <HomeLink to={to!} label={label} /> : <LevelLink to={to!} label={label} onBack={onBack} />}
                  <span className={styles.separator} aria-hidden="true">
                    <Icon name="chevronRight" size={14} />
                  </span>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function HomeLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className={`${styles.link} ${styles.home}`} aria-label={label} title={label}>
      <Icon name="home" size={16} />
    </Link>
  );
}

function LevelLink({ to, label, onBack }: { to: string; label: string; onBack?: () => void }) {
  function closeWhatIsOpen(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    onBack!(); // the link calls this only when there is an onBack
  }

  return (
    <>
      <span className={styles.backIcon} aria-hidden="true">
        <Icon name="chevronLeft" size={16} />
      </span>
      {/* Something is open on this page (the drawer): closing it is the way up, and the filters stay in the address */}
      <Link to={to} className={styles.link} onClick={onBack ? closeWhatIsOpen : undefined}>
        {label}
      </Link>
    </>
  );
}
