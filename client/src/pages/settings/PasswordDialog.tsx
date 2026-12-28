import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { changePassword } from '../../api/users.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useFields } from '../../hooks/useFields.ts';
import { useRequest } from '../../hooks/useRequest.ts';
import { passwordChangeProblems } from '../../utils/passwordChange.ts';
import AccountDialog from '../../components/AccountDialog/AccountDialog.tsx';
import Hint from '../../components/Form/Hint.tsx';
import TextField from '../../components/TextField/TextField.tsx';
import StrengthMeter from './StrengthMeter.tsx';

const EMPTY = { current: '', next: '', confirm: '' };

// One of the three passwords. children go below it.
interface PasswordFieldProps {
  name: keyof typeof EMPTY;
  label: string;
  fields: typeof EMPTY;
  change: (changes: Partial<typeof EMPTY>) => void;
  children?: ReactNode;
}

function PasswordField({ name, label, fields, change, children }: PasswordFieldProps) {
  return (
    <TextField
      name={name}
      label={label}
      type="password"
      autoComplete={name === 'current' ? 'current-password' : 'new-password'}
      value={fields[name]}
      onChange={(event) => change({ [name]: event.target.value })}
    >
      {children}
    </TextField>
  );
}

// Current password + new password twice. The server logs out every other device, and answers with a new token
// for this one: it is stored at once (renewSession), so the next request is already signed with it.
export default function PasswordDialog({ onChanged, onClose }: { onChanged: (message: string) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const { renewSession } = useAuth();
  const [fields, change] = useFields(() => EMPTY);
  const { busy, error, run } = useRequest({ leaves: true });
  const wrong = passwordChangeProblems(fields);
  const problems = {
    current: wrong.current && t(wrong.current),
    next: wrong.next && t(wrong.next),
    confirm: wrong.confirm && t(wrong.confirm),
  };

  function handleSubmit() {
    void run(async () => {
      renewSession(await changePassword(fields.current, fields.next));
      onChanged(t('settings.password.changed'));
    });
  }

  return (
    <AccountDialog
      title={t('settings.password.submit')}
      busy={busy}
      error={error}
      problems={problems}
      submitLabel={busy ? t('settings.password.changing') : t('settings.password.submit')}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <PasswordField name="current" label={t('settings.password.current')} fields={fields} change={change} />
      <PasswordField name="next" label={t('settings.password.new')} fields={fields} change={change}>
        <StrengthMeter password={fields.next} />
        <Hint>{t('settings.password.hint')}</Hint>
      </PasswordField>
      <PasswordField name="confirm" label={t('settings.password.confirm')} fields={fields} change={change} />
    </AccountDialog>
  );
}
