import Alert from '../../components/Alert/Alert.jsx';
import Button from '../../components/Button/Button.jsx';
import Form from '../../components/Form/Form.jsx';
import styles from './Settings.module.css';

// The form of a settings card: its fields, why the server refused it, and the button that sends it.
// busy and error come from useRequest (hooks/useRequest.js). canSubmit: false while there is nothing to send. tone and icon:
// the look of the button. Any other prop (problems, onSubmit...) goes to the Form.
export default function SettingsForm({ busy, error, submitLabel, busyLabel, tone, icon, canSubmit = true, children, ...form }) {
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
