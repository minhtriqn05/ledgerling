import type { ComponentProps } from 'react';
import Alert from '../../components/Alert/Alert.tsx';
import Button from '../../components/Button/Button.tsx';
import Form from '../../components/Form/Form.tsx';
import type { IconName } from '../../components/Icon.tsx';
import styles from './Settings.module.css';

// The form of a settings card: its fields, why the server refused it, and the button that sends it.
// busy and error come from useRequest (hooks/useRequest.ts). canSubmit: false while there is nothing to send. tone and icon:
// the look of the button. Any other prop (problems, onSubmit...) goes to the Form.
interface SettingsFormProps extends ComponentProps<typeof Form> {
  busy: boolean;
  error: string;
  submitLabel: string;
  busyLabel: string;
  tone?: ComponentProps<typeof Button>['variant'];
  icon?: IconName;
  canSubmit?: boolean;
}

export default function SettingsForm(props: SettingsFormProps) {
  const { busy, error, submitLabel, busyLabel, tone, icon, canSubmit = true, children, ...form } = props;
  return (
    <Form {...form}>
      {children}
      {error && <Alert>{error}</Alert>}
      <div className={styles.actions}>
        <Button needsNetwork type="submit" variant={tone} icon={icon} disabled={busy || !canSubmit}>
          {busy ? busyLabel : submitLabel}
        </Button>
      </div>
    </Form>
  );
}
