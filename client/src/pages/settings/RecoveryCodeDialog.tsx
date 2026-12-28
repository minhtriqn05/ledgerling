import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { makeRecoveryCode } from '../../api/users.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import AccountDialog from '../../components/AccountDialog/AccountDialog.tsx';
import PasswordStep from '../../components/AccountDialog/PasswordStep.tsx';
import Hint from '../../components/Form/Hint.tsx';
import RecoveryCode from '../../components/RecoveryCode/RecoveryCode.tsx';

// A new recovery code: first the password, then the code, which nobody can look up afterwards.
export default function RecoveryCodeDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { user, updateUser } = useAuth();
  const [code, setCode] = useState('');

  async function make(password: string) {
    const { recoveryCode } = await makeRecoveryCode(password);
    setCode(recoveryCode);
    updateUser({ ...user!, hasRecoveryCode: true });
  }

  if (!code) {
    return (
      <PasswordStep
        title={t('auth.code')}
        text={t(user!.hasRecoveryCode ? 'settings.recovery.replaces' : 'settings.recovery.first')}
        label={t('settings.recovery.make')}
        busyLabel={t('settings.recovery.making')}
        action={make}
        onClose={onClose}
      />
    );
  }
  return (
    <AccountDialog title={t('auth.keepCode')} busy={false} error="" submitLabel={t('auth.codeKept')} onSubmit={onClose} onClose={onClose}>
      <Hint>{t('auth.keepCodeText')}</Hint>
      <RecoveryCode code={code} email={user!.email} />
    </AccountDialog>
  );
}
