import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { User } from '../../api/types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { waitingEntries } from '../../outbox/outbox.ts';
import { isUnsent } from '../../outbox/queue.ts';
import Avatar from '../Avatar/Avatar.tsx';
import Button from '../Button/Button.tsx';
import Icon from '../Icon.tsx';
import Modal from '../Modal/Modal.tsx';
import ModalBody from '../Modal/ModalBody.tsx';
import PageGrid from '../PageGrid/PageGrid.tsx';
import LightChoice from './LightChoice.tsx';
import ThemeChoice from './ThemeChoice.tsx';
import styles from './MoreSheet.module.css';

interface MoreSheetProps {
  user: User;
  onPicture: () => void; // another avatar
  onClose: () => void;
  onLogout: (leave: () => void) => void; // asks first
}

// What the menu has no room for: the person, the other pages, how the app looks, and the way out
export default function MoreSheet({ user, onPicture, onClose, onLogout }: MoreSheetProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { logout } = useAuth();

  function leave() {
    logout();
    navigate('/login', { replace: true });
  }
  function handleLogout() {
    if (!waitingEntries().some(isUnsent)) return leave();
    onClose();
    onLogout(leave);
  }

  const avatar = <Avatar name={user.name} avatar={user.avatar} size="lg" />;
  // Everybody who tries the demo shares one account, and its picture stays as it is
  const picture = user.isDemo ? avatar : (
    <button type="button" className={styles.picture} aria-label={t('avatar.change')} onClick={onPicture}>
      {avatar}
      <span className={styles.pen}>
        <Icon name="edit" size={13} />
      </span>
    </button>
  );

  return (
    <Modal title={<span data-testid="account-name">{user.name}</span>} before={picture} onClose={onClose} data-testid="more">
      <ModalBody>
        <PageGrid onLeave={onClose} />
        <div className={styles.choice}>
          {t('settings.appearance.title')}
          <ThemeChoice />
        </div>
        <div className={styles.choice}>
          {t('settings.appearance.daylight')}
          <LightChoice />
        </div>
        <Button variant="secondary" icon="logout" block onClick={handleLogout}>
          {t('nav.logout')}
        </Button>
      </ModalBody>
    </Modal>
  );
}
