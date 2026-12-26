import { useLayoutEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { navGroups, navItems } from '../../config/navItems.js';
import { getPageReady } from '../../config/pages.js';
import { useGetReady } from '../../hooks/useGetReady.js';
import Icon from '../Icon.jsx';
import styles from './SidebarNav.module.css';

// Where the sliding pill behind the open page's link goes. Measured from the link, so it fits any language and screen.
function useIndicator(navRef, collapsed, menuOpen) {
  const { i18n } = useTranslation();
  const { pathname } = useLocation();
  const [indicator, setIndicator] = useState(null);

  useLayoutEffect(() => {
    function measure() {
      const active = navRef.current?.querySelector('[aria-current="page"]');
      setIndicator(active ? { height: active.offsetHeight, transform: `translateY(${active.offsetTop}px)` } : null);
    }
    measure();
    // A closed phone menu measures 0, so going from a narrow to a wide window needs a new measurement
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
    // Everything that moves or resizes the links: another page or language, a folded sidebar, an opened phone menu
  }, [navRef, pathname, i18n.resolvedLanguage, collapsed, menuOpen]);

  return indicator;
}

// The page behind a link is made ready before the click, so it opens with its content
function MenuLink({ item: { path, labelKey, icon }, onLeave }) {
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
      {icon && <Icon name={icon} />}
      <span className={styles.navLabel}>{t(labelKey)}</span>
    </NavLink>
  );
}

// The links of the menu in their groups (config/navItems.js). onLeave() runs when a link is clicked.
export default function SidebarNav({ isAdmin, collapsed, menuOpen, onLeave }) {
  const { t } = useTranslation();
  const navRef = useRef(null);
  const indicator = useIndicator(navRef, collapsed, menuOpen);
  const items = navItems.filter((item) => !item.adminOnly || isAdmin);

  return (
    <nav className={styles.nav} ref={navRef} aria-label={t('nav.main')}>
      {indicator && <span className={styles.indicator} style={indicator} aria-hidden="true" />}
      {navGroups.map((group) => (
        <div key={group} role="group" aria-label={t(`nav.groups.${group}`)} className={styles.navGroup}>
          <span className={`eyebrow ${styles.groupLabel}`} aria-hidden="true">
            {t(`nav.groups.${group}`)}
          </span>
          {items
            .filter((item) => item.group === group)
            .map((item) => (
              <MenuLink key={item.path} item={item} onLeave={onLeave} />
            ))}
        </div>
      ))}
    </nav>
  );
}
