import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.jsx';
import Icon from '../Icon.jsx';
import LanguageSwitcher from '../LanguageSwitcher/LanguageSwitcher.jsx';
import LiveStatus from '../LiveStatus/LiveStatus.jsx';
import Logo from '../Logo/Logo.jsx';
import ThemeToggle from '../ThemeToggle/ThemeToggle.jsx';
import UserMenu from '../UserMenu/UserMenu.jsx';
import PhoneBar from './PhoneBar.jsx';
import SearchButton from './SearchButton.jsx';
import SidebarNav from './SidebarNav.jsx';
import styles from './Sidebar.module.css';

// While the menu of a phone is open: Escape or a click outside closes it. The tour may open it and has its own buttons
// outside it.
function useCloseFromOutside(ref, isOpen, onClose) {
  useEffect(() => {
    if (!isOpen) return undefined;

    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }
    function handlePointerDown(event) {
      if (!ref.current.contains(event.target) && !event.target.closest?.('[data-keep-menu]')) onClose();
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
function FoldButton({ collapsed, onClick }) {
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

// The logo, the links, the language and the account: a dark floating column on a wide screen; on a phone one bar with a
// menu that opens below it.
export default function Sidebar({ narrow, collapsed, onFold, menuOpen, onMenuChange, onSearch, onShortcuts, onTour }) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const ref = useRef(null);
  const closeMenu = () => onMenuChange(false);
  useCloseFromOutside(ref, menuOpen, closeMenu);

  // logout() removes the token from localStorage and clears the user in AuthContext.
  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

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
        {narrow && <PhoneBar menuOpen={menuOpen} onToggleMenu={() => onMenuChange(!menuOpen)} />}
      </div>

      {/* A column inside the sidebar on wide screens, a dropdown panel on narrow ones */}
      <div id="main-menu" className={`${styles.panel} ${menuOpen ? styles.panelOpen : ''}`}>
        {narrow && <SearchButton onClick={onSearch} />}
        <SidebarNav isAdmin={user?.role === 'admin'} collapsed={collapsed} menuOpen={menuOpen} onLeave={closeMenu} />

        <div className={styles.panelFooter}>
          <div className={styles.footerRow}>
            <LanguageSwitcher className={styles.language} />
            <FoldButton collapsed={collapsed} onClick={onFold} />
            {narrow && <ThemeToggle />}
          </div>
          {user && <UserMenu user={user} onShortcuts={onShortcuts} onTour={onTour} onLogout={handleLogout} onLeave={closeMenu} />}
        </div>
      </div>
    </aside>
  );
}
