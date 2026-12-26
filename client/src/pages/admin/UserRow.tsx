import { useTranslation } from 'react-i18next';
import type { AdminUser } from '../../api/types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { canChangeStatus } from '../../utils/admin.ts';
import { formatDateDMY, formatNumber } from '../../utils/format.ts';
import Avatar from '../../components/Avatar/Avatar.tsx';
import Button from '../../components/Button/Button.tsx';
import SrOnly from '../../components/SrOnly/SrOnly.tsx';
import styles from './UsersTable.module.css';

// One account in the table (a card on a phone, where data-label is the name of the column next to the value).
export default function UserRow({ user, onChangeStatus }: { user: AdminUser; onChangeStatus: () => void }) {
  const { t } = useTranslation();
  const { user: me } = useAuth();
  const disabled = user.status === 'disabled';
  // Only a signed-in admin gets to the table, so there is a me
  const canChange = canChangeStatus(user, me!._id);

  return (
    <tr>
      <td data-label={t('admin.users.columns.name')} className={styles.name}>
        <span className={styles.person}>
          <Avatar name={user.name} avatar={user.avatar} size="xs" />
          <span className={styles.personName}>{user.name}</span>
          {user._id === me!._id && <span className={styles.you}>{t('admin.users.you')}</span>}
        </span>
      </td>
      <td data-label={t('admin.users.columns.email')} className={styles.email}>
        {user.email}
      </td>
      <td data-label={t('admin.users.columns.role')}>
        <span className={`${styles.badge} ${user.role === 'admin' ? styles.admin : styles.plain}`}>
          {t(`admin.users.roles.${user.role}`)}
        </span>
      </td>
      <td data-label={t('admin.users.columns.status')}>
        <span className={`${styles.badge} ${disabled ? styles.disabled : styles.active}`}>
          {t(`admin.users.statuses.${user.status}`)}
        </span>
      </td>
      <td data-label={t('admin.users.columns.joined')}>{formatDateDMY(user.createdAt)}</td>
      <td data-label={t('admin.users.columns.transactions')} className={styles.number}>
        {formatNumber(user.transactionCount)}
      </td>
      <td className={`${styles.action} ${canChange ? '' : styles.noAction}`}>
        {canChange ? (
          <Button
            needsNetwork
            variant="secondary"
            className={styles.rowButton}
            aria-label={t(disabled ? 'admin.users.enableFor' : 'admin.users.disableFor', { name: user.name })}
            onClick={onChangeStatus}
          >
            {t(disabled ? 'admin.users.enable' : 'admin.users.disable')}
          </Button>
        ) : (
          <span className={styles.none} title={t('admin.users.noAction')}>
            <span aria-hidden="true">—</span>
            <SrOnly>{t('admin.users.noAction')}</SrOnly>
          </span>
        )}
      </td>
    </tr>
  );
}
