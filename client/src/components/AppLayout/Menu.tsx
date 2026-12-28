import { useRef } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { User } from '../../api/types.ts';
import { navItems, type NavItem } from '../../config/navItems.ts';
import { getPageReady } from '../../config/pages.ts';
import { useUnread } from '../../data/useUnread.ts';
import { useGetReady } from '../../hooks/useGetReady.ts';
import Avatar from '../Avatar/Avatar.tsx';
import CountBadge from '../CountBadge/CountBadge.tsx';
import Icon from '../Icon.tsx';
import Logo from '../Logo/Logo.tsx';
import QuickAddButton from '../QuickAdd/QuickAddButton.tsx';
import { useMenuShape } from './useMenuShape.ts';
import styles from './Menu.module.css';

const pages = navItems.filter(({ place }) => place !== undefined);

function PageLink({ item }: { item: NavItem }) {
  const { t } = useTranslation();
  const getReady = useGetReady(() => getPageReady(item.path));
  return (
    <NavLink to={item.path} end={item.path === '/'} className={styles.page} data-tour={`nav:${item.path}`} {...getReady}>
      {t(item.labelKey)}
    </NavLink>
  );
}

// The bell leads to the page of the notifications and counts the ones nobody has read
function Bell() {
  const { t } = useTranslation();
  const unread = useUnread();
  const getReady = useGetReady(() => getPageReady('/notifications'));
  const label = unread > 0 ? t('notifications.bellUnread', { count: unread }) : t('notifications.title');
  return (
    <NavLink to="/notifications" className={styles.round} aria-label={label} data-testid="bell" {...getReady}>
      <Icon name="bell" size={21} />
      <CountBadge count={unread} />
    </NavLink>
  );
}

interface MenuProps {
  user: User | null;
  onSearch: () => void;
  onQuickAdd: () => void;
  onMore: () => void;
}

// The menu over every page. It lies clear on the scene, and becomes a pill as soon as the paper comes up to it (useMenuShape). A
// phone has the pages in the bar at the bottom.
export default function Menu({ user, onSearch, onQuickAdd, onMore }: MenuProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLElement>(null);
  useMenuShape(ref);

  return (
    <header ref={ref} className={styles.menu} data-testid="menu">
      <Link to="/" className={styles.name} aria-label={t('nav.toDashboard')} data-testid="menu-logo">
        <Logo size={30} showName={false} />
        <span>Ledgerling</span>
      </Link>
      <nav className={styles.pages} aria-label={t('nav.main')}>
        {pages.map((item) => (
          <PageLink key={item.path} item={item} />
        ))}
      </nav>
      <button type="button" className={styles.round} aria-label={t('commandPalette.open')} data-tour="search" onClick={onSearch}>
        <Icon name="search" size={21} />
      </button>
      <Bell />
      <QuickAddButton onClick={onQuickAdd} />
      {user && (
        <button type="button" className={styles.person} aria-label={t('nav.openMore')} aria-haspopup="dialog" data-more data-tour="more" onClick={onMore}>
          <Avatar name={user.name} avatar={user.avatar} size="md" />
        </button>
      )}
    </header>
  );
}
