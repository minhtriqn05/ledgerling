import Alert from '../../components/Alert/Alert.jsx';
import Button from '../../components/Button/Button.jsx';
import styles from './Settings.module.css';

// The form of a settings card: its fields, the message when something is wrong, and the button that sends it.
// busy and error come from useRequest (hooks/useRequest.js). onSubmit() checks the fields and sends them.
// canSubmit: false while there is nothing to send. tone and icon: the look of the button. Any other prop goes to the <form>.
export default function SettingsForm({
  busy, error, submitLabel, busyLabel, tone, icon, canSubmit = true, onSubmit, children, ...rest
}) {
  function handleSubmit(event) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate {...rest}>
      {children}
      {error && <Alert>{error}</Alert>}
      <div className={styles.actions}>
        <Button needsNetwork type="submit" variant={tone} icon={icon} disabled={busy || !canSubmit}>
          {busy ? busyLabel : submitLabel}
        </Button>
      </div>
    </form>
  );
}
