import { useTranslation } from 'react-i18next';
import { deleteUser, makeResetLink, setUserRole, signOutUser } from '../../api/admin.ts';
import type { AdminUser } from '../../api/types.ts';
import { adminSite } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { useToast } from '../../context/ToastContext.tsx';
import type { DialogProps, Dialogs } from '../../hooks/useDialogs.ts';
import { useQuickChange } from '../../hooks/useQuickChange.ts';
import PasswordStep from '../../components/AccountDialog/PasswordStep.tsx';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import AnnouncementDialog from './AnnouncementDialog.tsx';
import UserDialog from './UserDialog.tsx';
import UserStatusDialog from './UserStatusDialog.tsx';

type Account = { user: AdminUser };
type StepProps = Account & { onClose: () => void };

// The new link is shown among what else can be done with the account, so that dialog opens again with it
function LinkStep({ user, onMade, onClose }: StepProps & { onMade: (link: string) => void }) {
  const { t } = useTranslation();
  async function make(password: string) {
    const { token } = await makeResetLink(user._id, password);
    onMade(`${window.location.origin}/reset-password#${token}`);
  }
  const text = t('admin.link.confirm', { name: user.name });
  return <PasswordStep title={t('admin.link.title')} text={text} label={t('admin.link.make')} busyLabel={t('admin.link.making')} action={make} onClose={onClose} />;
}

function RoleStep({ user, onDone, onClose }: StepProps & { onDone: (message: string) => void }) {
  const { t } = useTranslation();
  const isAdmin = user.role === 'admin';
  const words = isAdmin ? 'take' : 'give';
  async function change(password: string) {
    await setUserRole(user._id, isAdmin ? 'user' : 'admin', password);
    onDone(t(`admin.role.${words}Done`, { name: user.name }));
  }
  const text = t(`admin.role.${words}Text`, { name: user.name });
  return <PasswordStep title={t(`admin.role.${words}Title`)} text={text} label={t(`admin.role.${words}`)} busyLabel={t('common.saving')} action={change} onClose={onClose} />;
}

function DeleteStep({ user, onDone, onClose }: StepProps & { onDone: (message: string) => void }) {
  const { t } = useTranslation();
  async function remove(password: string) {
    await deleteUser(user._id, password);
    onDone(t('admin.delete.done', { name: user.name }));
  }
  const text = t('admin.delete.text', { name: user.name });
  return <PasswordStep title={t('admin.delete.title')} text={text} label={t('admin.users.delete')} busyLabel={t('common.deleting')} tone="danger" action={remove} onClose={onClose} />;
}

// The dialogs of the Admin page
export default function AdminDialogs({ dialogs }: { dialogs: Dialogs }) {
  const { t } = useTranslation();
  const { data: site } = useAnswer(adminSite, { enabled: dialogs.any });
  const toast = useToast();
  const quickChange = useQuickChange();

  async function signOut({ _id, name }: AdminUser) {
    const nothingToShow = () => () => {};
    if (await quickChange(nothingToShow, () => signOutUser(_id))) toast.success(t('admin.users.signedOut', { name }));
  }
  const statusText = ({ name }: AdminUser, status: AdminUser['status']) =>
    t(status === 'disabled' ? 'admin.dialog.disabled' : 'admin.dialog.enabled', { name });

  return (
    <OpenDialogs
      dialogs={dialogs}
      user={({ user, link }: Account & { link?: string }, close) => {
        // One dialog gives way to the next
        const goTo = (name: string, what: DialogProps = { user }) => () => {
          close();
          dialogs.open(name, what);
        };
        const actions = { onLink: goTo('link'), onRole: goTo('role'), onStatus: goTo('status'), onDelete: goTo('delete'), onSignOut: () => void signOut(user) };
        return <UserDialog user={user} isOwner={site?.isOwner ?? false} link={link} actions={actions} onClose={close} />;
      }}
      link={({ user }: Account, close) => (
        <LinkStep
          user={user}
          onMade={(link) => {
            close();
            dialogs.open('user', { user, link });
          }}
          onClose={close}
        />
      )}
      role={({ user }: Account, close, done) => <RoleStep user={user} onDone={done} onClose={close} />}
      delete={({ user }: Account, close, done) => <DeleteStep user={user} onDone={done} onClose={close} />}
      status={({ user }: Account, close, done) => (
        <UserStatusDialog user={user} onChanged={(changed, status) => done(statusText(changed, status))} onClose={close} />
      )}
      announcement={(_what, close, done) => <AnnouncementDialog people={site?.people ?? 0} onSent={done} onClose={close} />}
    />
  );
}
