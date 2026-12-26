import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { settingsPath } from '../../config/settingsSections.js';
import { NARROW_SCREEN, useMediaQuery } from '../../hooks/useMediaQuery.js';
import Icon from '../Icon.jsx';
import Popover from '../Popover/Popover.jsx';
import AccountButton from './AccountButton.jsx';
import ThemeRow from './ThemeRow.jsx';
import { useMenu } from './useMenu.js';
import styles from './UserMenu.module.css';

function MenuItem({ icon, onClick, children }) {
  return (
    <button type="button" role="menuitem" className={styles.item} onClick={onClick}>
      <Icon name={icon} size={18} />
      <span>{children}</span>
    </button>
  );
}

// The account at the bottom of the sidebar and its menu: Profile, Settings, a quick switch of the theme, Keyboard
// shortcuts (not on a phone, which has no keyboard), the tour and Log out.
// onLeave: an item that opens a page was chosen (the phone menu closes then).
export default function UserMenu({ user, onShortcuts, onTour, onLogout, onLeave }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const narrow = useMediaQuery(NARROW_SCREEN);
  const { triggerRef, menuRef, open, toggle, close, closeAndReturnFocus, handleKeyDown } = useMenu();

  function run(action) {
    closeAndReturnFocus();
    action();
  }

  function goTo(path) {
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
