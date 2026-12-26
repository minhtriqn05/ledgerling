import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.jsx';
import Avatar from '../Avatar/Avatar.jsx';
import Icon from '../Icon.jsx';
import NotificationBell from '../Notifications/NotificationBell.jsx';
import styles from './PhoneBar.module.css';

// The right side of the bar on a phone: the bell, the face of the account and the button that opens the menu
export default function PhoneBar({ menuOpen, onToggleMenu }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  return (
    <div className={styles.barActions}>
      <NotificationBell />
      {user && (
        <NavLink to="/settings" className={styles.barAvatar} aria-label={t('avatar.openProfile')} data-testid="bar-avatar">
          <Avatar name={user.name} avatar={user.avatar} />
        </NavLink>
      )}
      <button
        type="button"
        className={styles.menuButton}
        aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
        aria-expanded={menuOpen}
        aria-controls="main-menu"
        onClick={onToggleMenu}
      >
        <Icon name={menuOpen ? 'x' : 'menu'} />
      </button>
    </div>
  );
}
