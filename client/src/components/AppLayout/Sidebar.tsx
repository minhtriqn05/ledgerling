import { useEffect, useRef, type RefObject } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.tsx';
import { waitingEntries } from '../../outbox/outbox.ts';
import { isUnsent } from '../../outbox/queue.ts';
import Icon from '../Icon.tsx';
import LanguageSwitcher from '../LanguageSwitcher/LanguageSwitcher.tsx';
import LiveStatus from '../LiveStatus/LiveStatus.tsx';
import Logo from '../Logo/Logo.tsx';
import ThemeToggle from '../ThemeToggle/ThemeToggle.tsx';
import UserMenu from '../UserMenu/UserMenu.tsx';
import BottomBar from './BottomBar.tsx';
import PhoneBar from './PhoneBar.tsx';
import SearchButton from './SearchButton.tsx';
import SidebarNav from './SidebarNav.tsx';
import styles from './Sidebar.module.css';

// While the menu of a phone is open: Escape or a click outside closes it. The tour may open it and has its own buttons
// outside it.
function useCloseFromOutside(ref: RefObject<HTMLElement | null>, isOpen: boolean, onClose: () => void) {
  useEffect(() => {
    if (!isOpen) return undefined;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Element; // a pointer is always on an element
      if (!ref.current!.contains(target) && !target.closest?.('[data-keep-menu]')) onClose();
    }

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [ref, isOpen, onClose]);
}

// The small button that folds the sidebar; a phone has no sidebar to fold
function FoldButton({ collapsed, onClick }: { collapsed: boolean; onClick: () => void }) {
  const { t } = useTranslation();
  const label = collapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar');
  return (
    <button
      type="button"
      className={styles.collapseButton}
      aria-label={label}
      aria-expanded={!collapsed}
      data-tooltip={label}
      data-testid="sidebar-toggle"
      onClick={onClick}
    >
      <Icon name={collapsed ? 'chevronsRight' : 'chevronsLeft'} size={18} />
    </button>
  );
}

interface SidebarProps {
  narrow: boolean;
  collapsed: boolean;
  onFold: () => void;
  menuOpen: boolean;
  touring: boolean;
  onMenuChange: (open: boolean) => void;
  onQuickAdd: () => void;
  onSearch: () => void;
  onShortcuts: () => void;
  onTour: () => void;
  onLogout: (leave: () => void) => void; // asks first
}

// The logo, the links, the language and the account: a dark floating column on a wide screen; on a phone a
// bar at the top and one at the bottom, with a menu that opens above it.
export default function Sidebar(props: SidebarProps) {
  const { narrow, collapsed, onFold, menuOpen, touring, onMenuChange, onQuickAdd, onSearch, onShortcuts, onTour, onLogout } = props;
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const ref = useRef<HTMLElement>(null);
  const closeMenu = () => onMenuChange(false);
  useCloseFromOutside(ref, menuOpen, closeMenu);

  // logout() removes the token from localStorage and clears the user in AuthContext.
  function leave() {
    logout();
    navigate('/login', { replace: true });
  }
  const handleLogout = () => (waitingEntries().some(isUnsent) ? onLogout(leave) : leave());

  return (
    <aside className={styles.sidebar} ref={ref} data-tone="noir">
      <div className={styles.bar}>
        <div className={styles.brand}>
          {/* The way back to the landing page, also for somebody who is signed in */}
          <Link to="/welcome" className={styles.logoLink} title={t('nav.toWelcome')} data-testid="sidebar-logo">
            <Logo size={34} showName={!collapsed} />
          </Link>
          <LiveStatus className={styles.live} />
        </div>
        {narrow && <PhoneBar />}
      </div>

      {/* A column inside the sidebar on wide screens, a panel above the bottom bar on narrow ones */}
      <div id="main-menu" className={`${styles.panel} ${menuOpen ? styles.panelOpen : ''}`}>
        {narrow && <SearchButton onClick={onSearch} />}
        <SidebarNav
          isAdmin={user?.role === 'admin'}
          collapsed={collapsed}
          menuOpen={menuOpen}
          touring={touring}
          onLeave={closeMenu}
        />

        <div className={styles.panelFooter}>
          <div className={styles.footerRow}>
            <LanguageSwitcher className={styles.language} />
            <FoldButton collapsed={collapsed} onClick={onFold} />
            {narrow && <ThemeToggle />}
          </div>
          {user && <UserMenu user={user} onShortcuts={onShortcuts} onTour={onTour} onLogout={handleLogout} onLeave={closeMenu} />}
        </div>
      </div>
      {narrow && (
        <BottomBar menuOpen={menuOpen} onToggleMenu={() => onMenuChange(!menuOpen)} onLeave={closeMenu} onQuickAdd={onQuickAdd} />
      )}
    </aside>
  );
}
