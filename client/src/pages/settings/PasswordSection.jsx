import { useTranslation } from 'react-i18next';
import { changePassword } from '../../api/users.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useUnsavedChanges } from '../../context/UnsavedChangesContext.jsx';
import { useFields } from '../../hooks/useFields.js';
import { useRequest } from '../../hooks/useRequest.js';
import { passwordChangeProblems } from '../../utils/validators.js';
import Card, { CardHeader } from '../../components/Card/Card.jsx';
import TextField from '../../components/TextField/TextField.jsx';
import SettingsForm from './SettingsForm.jsx';
import StrengthMeter from './StrengthMeter.jsx';
import styles from './Settings.module.css';

const EMPTY = { current: '', next: '', confirm: '' };

// One of the three passwords. children go below it.
function PasswordField({ name, label, fields, change, children }) {
  return (
    <TextField
      name={name}
      label={label}
      icon="lock"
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
export default function PasswordSection() {
  const { t } = useTranslation();
  const { renewSession } = useAuth();
  const toast = useToast();
  const [fields, change] = useFields(EMPTY);
  const { busy, error, run } = useRequest();
  const wrong = passwordChangeProblems(fields);
  const problems = {
    current: wrong.current && t(wrong.current),
    next: wrong.next && t(wrong.next),
    confirm: wrong.confirm && t(wrong.confirm),
  };
  useUnsavedChanges(Object.values(fields).some(Boolean));

  function handleSubmit() {
    run(async () => {
      renewSession(await changePassword(fields.current, fields.next));
      change(EMPTY);
      toast.success(t('settings.password.changed'));
    });
  }

  return (
    <Card>
      <CardHeader icon="lock" tone="periwinkle" title={t('settings.password.title')} subtitle={t('settings.password.text')} />
      <SettingsForm
        busy={busy}
        error={error}
        problems={problems}
        submitLabel={t('settings.password.submit')}
        busyLabel={t('settings.password.changing')}
        onSubmit={handleSubmit}
      >
        <PasswordField name="current" label={t('settings.password.current')} fields={fields} change={change} />
        <PasswordField name="next" label={t('settings.password.new')} fields={fields} change={change}>
          <StrengthMeter password={fields.next} />
          <p className={styles.hint}>{t('settings.password.hint')}</p>
        </PasswordField>
        <PasswordField name="confirm" label={t('settings.password.confirm')} fields={fields} change={change} />
      </SettingsForm>
    </Card>
  );
}
