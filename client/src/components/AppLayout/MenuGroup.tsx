import { useId } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isOpenPage, navItems, type NavGroup, type NavItem } from '../../config/navItems.ts';
import { getPageReady } from '../../config/pages.ts';
import { useGetReady } from '../../hooks/useGetReady.ts';
import { useStoredBoolean } from '../../hooks/useStoredBoolean.ts';
import Icon from '../Icon.tsx';
import styles from './SidebarNav.module.css';

function MenuLink({ item: { path, labelKey, icon }, onLeave }: { item: NavItem; onLeave: () => void }) {
  const { t } = useTranslation();
  const getReady = useGetReady(() => getPageReady(path));

  return (
    <NavLink
      to={path}
      end={path === '/'}
      className={({ isActive }) => `${styles.navItem} ${isActive ? styles.navActive : ''}`}
      data-tooltip={t(labelKey)}
      data-tour={`nav:${path}`}
      onClick={onLeave}
      {...getReady}
    >
      <Icon name={icon} />
      <span className={styles.navLabel}>{t(labelKey)}</span>
    </NavLink>
  );
}

export interface MenuGroupProps {
  group: NavGroup;
  isAdmin: boolean;
  // Every link shows, whatever was folded: in the sidebar of icons, which has no titles, and while the tour points at links
  allOpen: boolean;
  onLeave: () => void;
}

export function MenuLinks({ group, isAdmin, onLeave, only }: Omit<MenuGroupProps, 'allOpen'> & { only?: NavItem }) {
  return navItems
    .filter((item) => item.group === group && (!item.adminOnly || isAdmin) && (!only || item === only))
    .map((item) => <MenuLink key={item.path} item={item} onLeave={onLeave} />);
}

// One block of the menu. Its title folds it, and this browser remembers that. The open page stays in sight in a folded
// group, so the menu always says where you are.
export default function MenuGroup({ allOpen, onFold, ...links }: MenuGroupProps & { onFold: () => void }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [folded, setFolded] = useStoredBoolean(`ledgerling.menuFolded.${links.group}`);
  const id = useId();
  const title = t(`nav.groups.${links.group}`);
  const openPage = navItems.find((item) => item.group === links.group && isOpenPage(item.path, pathname));
  const isFolded = folded && !allOpen;

  function fold() {
    setFolded((value) => !value);
    onFold();
  }

  return (
    <div role="group" aria-label={title} className={styles.navGroup}>
      <button type="button" className={styles.groupTitle} aria-expanded={!isFolded} aria-controls={id} onClick={fold}>
        <span className={styles.navLabel}>{title}</span>
        <Icon name="chevronDown" size={14} />
      </button>
      <div id={id} className={styles.groupLinks}>
        {(!isFolded || openPage) && <MenuLinks {...links} only={isFolded ? openPage : undefined} />}
      </div>
    </div>
  );
}
