import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.tsx';
import { navItems, type NavItem } from '../../config/navItems.ts';
import { getPageReady } from '../../config/pages.ts';
import { useUnread } from '../../data/useUnread.ts';
import { useGetReady } from '../../hooks/useGetReady.ts';
import CountBadge from '../CountBadge/CountBadge.tsx';
import { objectPicture } from '../GlassObject/objects.ts';
import styles from './PageGrid.module.css';

function PageTile({ item, unread, onLeave }: { item: NavItem; unread: number; onLeave?: () => void }) {
  const { t } = useTranslation();
  const getReady = useGetReady(() => getPageReady(item.path));
  return (
    <NavLink to={item.path} className={styles.tile} data-place={item.place} onClick={onLeave} {...getReady}>
      <img src={objectPicture(item.object)} width="72" height="72" alt="" />
      {t(item.labelKey)}
      {item.path === '/notifications' && <CountBadge count={unread} />}
    </NavLink>
  );
}

// The pages that no bar has, each with its glass thing: in More, and where somebody has lost the way.
// all: also the ones that the menu of a wide screen shows anyway. onLeave: a page was chosen.
export default function PageGrid({ all = false, onLeave }: { all?: boolean; onLeave?: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const unread = useUnread();
  const pages = navItems.filter(({ place, adminOnly }) => place !== 'bar' && (!adminOnly || user?.role === 'admin'));
  return (
    <nav className={styles.grid} data-all={all || undefined} aria-label={t('nav.otherPages')}>
      {pages.map((item) => (
        <PageTile key={item.path} item={item} unread={unread} onLeave={onLeave} />
      ))}
    </nav>
  );
}
