import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.tsx';
import Avatar from '../Avatar/Avatar.tsx';
import NotificationBell from '../Notifications/NotificationBell.tsx';
import styles from './PhoneBar.module.css';

// What the top of a phone holds beside the logo: the bell and the way to the profile. The menu is at the bottom, under the
// thumb (BottomBar).
export default function PhoneBar() {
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
    </div>
  );
}
