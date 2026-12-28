import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { navItems, type NavItem } from '../../config/navItems.ts';
import { getPageReady } from '../../config/pages.ts';
import { useGetReady } from '../../hooks/useGetReady.ts';
import Icon from '../Icon.tsx';
import QuickAddButton from '../QuickAdd/QuickAddButton.tsx';
import styles from './BottomBar.module.css';

const [first, second, third] = navItems.filter(({ place }) => place === 'bar');

function Place({ item }: { item: NavItem }) {
  const { t } = useTranslation();
  const getReady = useGetReady(() => getPageReady(item.path));
  return (
    <NavLink to={item.path} end={item.path === '/'} className={styles.place} data-tour={`nav:${item.path}`} {...getReady}>
      <Icon name={item.icon} size={23} />
      <span>{t(item.labelKey)}</span>
    </NavLink>
  );
}

// The five places a thumb reaches on a phone
export default function BottomBar({ onQuickAdd, onMore }: { onQuickAdd: () => void; onMore: () => void }) {
  const { t } = useTranslation();
  return (
    <nav className={styles.bar} aria-label={t('nav.quickAccess')} data-testid="bottom-bar">
      <Place item={first!} />
      <Place item={second!} />
      <QuickAddButton round onClick={onQuickAdd} />
      <Place item={third!} />
      <button type="button" className={styles.place} aria-haspopup="dialog" data-more onClick={onMore}>
        <Icon name="menu" size={23} />
        <span>{t('nav.more')}</span>
      </button>
    </nav>
  );
}
