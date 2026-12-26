import { Link } from 'react-router-dom';
import Alert from '../../components/Alert/Alert.jsx';
import Button from '../../components/Button/Button.jsx';
import PageTitle from '../../components/PageTitle/PageTitle.jsx';
import styles from './AuthForm.module.css';

// The form of the Login and Register pages: the title, the fields (children), the message when something is wrong, the
// button and the link to the other page. busy and error come from useRequest (hooks/useRequest.js).
// onSubmit() checks the fields and sends them. otherPage: { question, to, label } ("New to Ledgerling?", "Create an account").
export default function AuthForm({ title, subtitle, busy, error, submitLabel, busyLabel, onSubmit, otherPage, children }) {
  function handleSubmit(event) {
    event.preventDefault();
    onSubmit();
  }

  return (
    // noValidate: the browser's own messages follow the browser language, so the checks of the pages show their own.
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div>
        <PageTitle>{title}</PageTitle>
        <p className={styles.subtitle}>{subtitle}</p>
      </div>

      {children}

      {error && <Alert>{error}</Alert>}

      <Button type="submit" block disabled={busy}>
        {busy ? busyLabel : submitLabel}
      </Button>

      <p className={styles.switch}>
        {otherPage.question}{' '}
        <Link to={otherPage.to} className={styles.link}>
          {otherPage.label}
        </Link>
      </p>
    </form>
  );
}
