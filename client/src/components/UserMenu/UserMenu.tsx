import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { User } from '../../api/types.ts';
import { settingsPath } from '../../config/settingsSections.ts';
import { NARROW_SCREEN, useMediaQuery } from '../../hooks/useMediaQuery.ts';
import MenuItem from '../ActionMenu/MenuItem.tsx';
import Popover from '../Popover/Popover.tsx';
import AccountButton from './AccountButton.tsx';
import ThemeRow from './ThemeRow.tsx';
import { useMenu } from './useMenu.ts';
import styles from './UserMenu.module.css';

interface UserMenuProps {
  user: User;
  onShortcuts: () => void;
  onTour: () => void;
  onLogout: () => void;
  onLeave?: () => void;
}

// The account at the bottom of the sidebar and its menu: Profile, Settings, a quick switch of the theme, Keyboard
// shortcuts (not on a phone, which has no keyboard), the tour and Log out.
// onLeave: an item that opens a page was chosen (the phone menu closes then).
export default function UserMenu({ user, onShortcuts, onTour, onLogout, onLeave }: UserMenuProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const narrow = useMediaQuery(NARROW_SCREEN);
  const { triggerRef, menuRef, open, toggle, close, closeAndReturnFocus, handleKeyDown } = useMenu();

  function run(action: () => void) {
    closeAndReturnFocus();
    action();
  }

  function goTo(path: string) {
    run(() => {
      navigate(path);
      onLeave?.();
    });
  }

  return (
    <>
      <AccountButton ref={triggerRef} user={user} open={open} onClick={toggle} />

      <Popover anchorRef={triggerRef} open={open} onClose={close} className={styles.panel}>
        <div ref={menuRef} role="menu" aria-label={t('userMenu.label')} className={styles.menu} onKeyDown={handleKeyDown}>
          <MenuItem icon="user" onClick={() => goTo(settingsPath('profile'))}>
            {t('userMenu.profile')}
          </MenuItem>
          <MenuItem icon="settings" onClick={() => goTo('/settings')}>
            {t('nav.settings')}
          </MenuItem>

          <div className={styles.separator} role="separator" />
          <ThemeRow />
          <div className={styles.separator} role="separator" />

          {!narrow && (
            <MenuItem icon="keyboard" onClick={() => run(onShortcuts)}>
              {t('shortcuts.title')}
            </MenuItem>
          )}
          <MenuItem icon="compass" onClick={() => run(onTour)}>
            {t('tour.open')}
          </MenuItem>

          <div className={styles.separator} role="separator" />

          <MenuItem icon="logout" onClick={() => run(onLogout)}>
            {t('nav.logout')}
          </MenuItem>
        </div>
      </Popover>
    </>
  );
}
