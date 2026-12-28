import { useState, type ComponentProps, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useRequest } from '../../hooks/useRequest.ts';
import Hint from '../Form/Hint.tsx';
import TextField from '../TextField/TextField.tsx';
import AccountDialog from './AccountDialog.tsx';

interface PasswordStepProps {
  title: string;
  text: ReactNode;
  label: string;
  busyLabel: string;
  tone?: ComponentProps<typeof AccountDialog>['tone'];
  action: (password: string) => Promise<void>;
  onClose: () => void;
}

// For what an open computer is not enough: the password is typed once more, and the server checks it.
// action(password) sends the request and then closes the dialog, or puts the next step in its place.
export default function PasswordStep({ title, text, label, busyLabel, tone, action, onClose }: PasswordStepProps) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const { busy, error, run } = useRequest({ leaves: true });

  return (
    <AccountDialog
      title={title}
      busy={busy}
      error={error}
      submitLabel={busy ? busyLabel : label}
      tone={tone}
      canSubmit={password.length > 0}
      onSubmit={() => run(() => action(password))}
      onClose={onClose}
    >
      <Hint>{text}</Hint>
      <TextField
        label={t('settings.danger.password')}
        type="password"
        name="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
    </AccountDialog>
  );
}
