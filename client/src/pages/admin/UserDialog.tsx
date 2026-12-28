import { useTranslation } from 'react-i18next';
import type { AdminUser } from '../../api/types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useCopy } from '../../hooks/useCopy.ts';
import { canChange } from '../../utils/admin.ts';
import { formatNumber } from '../../utils/format.ts';
import { formatMonthInside, toDateInput } from '../../utils/vnDate.ts';
import Button from '../../components/Button/Button.tsx';
import ControlList, { ControlRow } from '../../components/ControlList/ControlList.tsx';
import Hint from '../../components/Form/Hint.tsx';
import Modal from '../../components/Modal/Modal.tsx';
import ModalBody from '../../components/Modal/ModalBody.tsx';
import CodeBox from '../../components/RecoveryCode/CodeBox.tsx';
import Switch from '../../components/Switch/Switch.tsx';

// What can be done with somebody's account. Each of them is asked about once more, or has a dialog for the password.
interface UserActions {
  onLink: () => void;
  onSignOut: () => void;
  onRole: () => void;
  onStatus: () => void;
  onDelete: () => void;
}

interface UserDialogProps {
  user: AdminUser;
  isOwner: boolean; // the admin who looks may give and take the role
  link?: string; // it was made a moment ago, and only now it can be seen
  actions: UserActions;
  onClose: () => void;
}

// The link that lets somebody choose a new password, to be sent to them
function FreshLink({ link }: { link: string }) {
  const { t } = useTranslation();
  const { copied, copy } = useCopy();
  return (
    <div role="status">
      <CodeBox long>{link}</CodeBox>
      <Hint>{t('admin.link.once')}</Hint>
      <Button block onClick={() => copy(link)}>
        {t(copied ? 'common.copied' : 'admin.link.copy')}
      </Button>
    </div>
  );
}

function Actions({ user, isOwner, hasLink, actions }: { user: AdminUser; isOwner: boolean; hasLink: boolean; actions: UserActions }) {
  const { t } = useTranslation();
  return (
    <ControlList>
      {!hasLink && (
        <ControlRow name={t('admin.link.title')} text={t('admin.link.text')}>
          <Button needsNetwork variant="secondary" size="sm" onClick={actions.onLink}>
            {t('admin.link.make')}
          </Button>
        </ControlRow>
      )}
      <ControlRow name={t('admin.users.signOut')} text={t('admin.users.signOutText')}>
        <Button needsNetwork variant="secondary" size="sm" onClick={actions.onSignOut}>
          {t('nav.logout')}
        </Button>
      </ControlRow>
      {isOwner && (
        <ControlRow nameId="admin-role" name={t('admin.users.role')} text={t('admin.users.roleText')}>
          <Switch checked={user.role === 'admin'} aria-labelledby="admin-role" onChange={actions.onRole} />
        </ControlRow>
      )}
      <ControlRow nameId="admin-lock" name={t('admin.users.lock')} text={t('admin.users.lockText')}>
        <Switch checked={user.status === 'disabled'} aria-labelledby="admin-lock" onChange={actions.onStatus} />
      </ControlRow>
      <ControlRow name={t('admin.users.delete')} text={t('admin.users.deleteText')}>
        <Button needsNetwork variant="danger" size="sm" onClick={actions.onDelete}>
          {t('common.delete')}
        </Button>
      </ControlRow>
    </ControlList>
  );
}

// One account and what an admin can do with it. How much money somebody has is nobody's business: only the number of transactions shows.
export default function UserDialog({ user, isOwner, link, actions, onClose }: UserDialogProps) {
  const { t } = useTranslation();
  const { user: me } = useAuth();
  const about = { email: user.email, date: formatMonthInside(toDateInput(user.createdAt).slice(0, 7)), entries: formatNumber(user.transactionCount) };

  return (
    <Modal title={user.name} onClose={onClose}>
      <ModalBody>
        <Hint>{t('admin.users.about', about)}</Hint>
        {link && <FreshLink link={link} />}
        {canChange(user, me!, isOwner) ? (
          <Actions user={user} isOwner={isOwner} hasLink={Boolean(link)} actions={actions} />
        ) : (
          <Hint>{t(user.isDemo ? 'admin.users.onlyLook' : 'admin.users.noAction')}</Hint>
        )}
      </ModalBody>
    </Modal>
  );
}
