import type { ComponentProps } from 'react';
import type { User } from '../../api/types.ts';
import Avatar from '../Avatar/Avatar.tsx';
import Icon from '../Icon.tsx';
import styles from './AccountButton.module.css';

interface AccountButtonProps extends ComponentProps<'button'> {
  user: User;
  open: boolean;
}

// The card at the bottom of the sidebar: the avatar, the name and the email. It opens the menu of the account.
// The folded sidebar finds its parts by their data attributes (AppLayout/Sidebar.module.css).
export default function AccountButton({ user, open, ...rest }: AccountButtonProps) {
  return (
    <button
      type="button"
      className={styles.card}
      aria-haspopup="menu"
      aria-expanded={open}
      data-testid="account"
      data-tour="account"
      data-tooltip={user.name}
      {...rest}
    >
      <Avatar name={user.name} avatar={user.avatar} />
      <span className={styles.text} data-account-text>
        <strong className={styles.name} data-testid="account-name">
          {user.name}
        </strong>
        {/* For the eye: the name of the button is the name of the person */}
        <span className={styles.email} aria-hidden="true">
          {user.email}
        </span>
      </span>
      <span className={styles.chevron} data-account-chevron>
        <Icon name="chevronDown" size={16} />
      </span>
    </button>
  );
}
