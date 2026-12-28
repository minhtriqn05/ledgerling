import { useTranslation } from 'react-i18next';
import TextField from '../../components/TextField/TextField.tsx';
import { MIN_PASSWORD } from '../../utils/validators.ts';

interface NewPasswordFieldProps {
  label: string;
  value: string;
  onChange: (password: string) => void;
}

// The password somebody chooses, for a new account or in the place of a forgotten one
export default function NewPasswordField({ label, value, onChange }: NewPasswordFieldProps) {
  const { t } = useTranslation();
  return (
    <TextField
      name="password"
      label={label}
      type="password"
      autoComplete="new-password"
      minLength={MIN_PASSWORD}
      maxLength={72}
      required
      value={value}
      placeholder={t('auth.passwordHint')}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
