import { Link } from 'react-router-dom';
import Alert from '../../components/Alert/Alert.jsx';
import Button from '../../components/Button/Button.jsx';
import Form from '../../components/Form/Form.jsx';
import PageTitle from '../../components/PageTitle/PageTitle.jsx';
import styles from './AuthForm.module.css';

// The form of the Login and Register pages: the title, the fields (children), why the server refused it, the button and the
// link to the other page. busy and error come from useRequest (hooks/useRequest.js). problems and onSubmit: see Form.
// otherPage: { question, to, label } ("New to Ledgerling?", "Create an account").
export default function AuthForm({ title, subtitle, busy, error, problems, submitLabel, busyLabel, onSubmit, otherPage, children }) {
  return (
    <Form className={styles.form} problems={problems} onSubmit={onSubmit}>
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
    </Form>
  );
}
