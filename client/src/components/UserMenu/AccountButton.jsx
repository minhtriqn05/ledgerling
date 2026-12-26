import Avatar from '../Avatar/Avatar.jsx';
import Icon from '../Icon.jsx';
import styles from './AccountButton.module.css';

// The card at the bottom of the sidebar: the avatar, the name and the email. It opens the menu of the account.
// The folded sidebar finds its parts by their data attributes (AppLayout/Sidebar.module.css).
export default function AccountButton({ user, open, ...rest }) {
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
