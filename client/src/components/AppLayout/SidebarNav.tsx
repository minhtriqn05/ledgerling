import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { foldableGroups } from '../../config/navItems.ts';
import MenuGroup, { MenuLinks } from './MenuGroup.tsx';
import styles from './SidebarNav.module.css';

// Where the glass pill stands: behind the link of the open page. `layout` is everything else that moves or resizes the
// links: a folded sidebar or group, an opened phone menu.
function useIndicator(navRef: RefObject<HTMLElement | null>, layout: string) {
  const { i18n } = useTranslation();
  const { pathname } = useLocation();
  const [indicator, setIndicator] = useState<{ height: number; transform: string } | null>(null);

  useLayoutEffect(() => {
    function measure() {
      const active = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
      setIndicator(active ? { height: active.offsetHeight, transform: `translateY(${active.offsetTop}px)` } : null);
    }
    measure();
    // A closed phone menu measures 0, so going from a narrow to a wide window needs a new measurement
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [navRef, pathname, i18n.resolvedLanguage, layout]);

  return indicator;
}

interface SidebarNavProps {
  isAdmin: boolean;
  collapsed: boolean;
  menuOpen: boolean;
  touring: boolean;
  onLeave: () => void;
}

// The links of the menu in their groups, with a glass pill behind the open page
export default function SidebarNav({ isAdmin, collapsed, menuOpen, touring, onLeave }: SidebarNavProps) {
  const { t } = useTranslation();
  const navRef = useRef<HTMLElement>(null);
  const [folds, setFolds] = useState(0);
  const indicator = useIndicator(navRef, `${collapsed} ${menuOpen} ${touring} ${folds}`);
  const links = { isAdmin, onLeave };

  return (
    <nav className={styles.nav} ref={navRef} aria-label={t('nav.main')}>
      {indicator && <span className={styles.indicator} style={indicator} aria-hidden="true" />}
      {foldableGroups.map((group) => (
        <MenuGroup
          key={group}
          group={group}
          allOpen={collapsed || touring}
          onFold={() => setFolds((count) => count + 1)}
          {...links}
        />
      ))}
      <div role="group" aria-label={t('nav.groups.account')} className={`${styles.navGroup} ${styles.account}`}>
        <MenuLinks group="account" {...links} />
      </div>
    </nav>
  );
}
