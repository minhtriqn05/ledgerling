import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isOpenPage, navItems } from '../../config/navItems.ts';
import { getPageReady } from '../../config/pages.ts';
import { useGetReady } from '../../hooks/useGetReady.ts';
import Icon, { type IconName } from '../Icon.tsx';
import QuickAddButton from '../QuickAdd/QuickAddButton.tsx';
import styles from './BottomBar.module.css';

const PLANS = navItems.filter((item) => item.group === 'plans').map((item) => item.path);

interface PlaceProps {
  to: string;
  icon: IconName;
  label: string;
  active: boolean;
  onLeave: () => void;
}

function Place({ to, icon, label, active, onLeave }: PlaceProps) {
  const { pathname } = useLocation();
  const getReady = useGetReady(() => getPageReady(to));
  const current = pathname === to ? 'page' : 'true'; // "true": a page of this place, but not the one the link opens
  return (
    <Link to={to} className={styles.place} aria-current={active ? current : undefined} onClick={onLeave} {...getReady}>
      <Icon name={icon} size={22} />
      <span className={styles.label}>{label}</span>
    </Link>
  );
}

interface BottomBarProps {
  menuOpen: boolean;
  onToggleMenu: () => void;
  onLeave: () => void;
  onQuickAdd: () => void;
}

// The five places a thumb reaches on a phone. "More" opens the whole menu above the bar.
export default function BottomBar({ menuOpen, onToggleMenu, onLeave, onQuickAdd }: BottomBarProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const inPlans = PLANS.some((path) => isOpenPage(path, pathname));
  const elsewhere = pathname !== '/' && !isOpenPage('/transactions', pathname) && !inPlans;

  return (
    <nav className={styles.bar} aria-label={t('nav.quickAccess')}>
      <Place to="/" icon="dashboard" label={t('nav.dashboard')} active={pathname === '/'} onLeave={onLeave} />
      <Place
        to="/transactions"
        icon="transactions"
        label={t('nav.transactions')}
        active={isOpenPage('/transactions', pathname)}
        onLeave={onLeave}
      />
      <QuickAddButton round onClick={onQuickAdd} />
      <Place to="/budgets" icon="gauge" label={t('nav.groups.plans')} active={inPlans} onLeave={onLeave} />
      <button
        type="button"
        className={styles.place}
        aria-expanded={menuOpen}
        aria-controls="main-menu"
        data-here={elsewhere || undefined}
        onClick={onToggleMenu}
      >
        <Icon name={menuOpen ? 'x' : 'menu'} size={22} />
        <span className={styles.label}>{t('nav.more')}</span>
      </button>
    </nav>
  );
}
