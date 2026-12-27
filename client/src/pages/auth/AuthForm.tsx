import type { ComponentProps, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Alert from '../../components/Alert/Alert.tsx';
import { useSceneWaiting } from '../../components/AuthLayout/authOutlet.ts';
import Button from '../../components/Button/Button.tsx';
import Form from '../../components/Form/Form.tsx';
import PageTitle from '../../components/PageTitle/PageTitle.tsx';
import WakingText from '../../components/WakingScene/WakingText.tsx';
import type { useRequest } from '../../hooks/useRequest.ts';
import styles from './AuthForm.module.css';

type Request = ReturnType<typeof useRequest>;

interface AuthFormProps {
  title: string;
  subtitle: string;
  request: Request;
  refusals: Record<string, string>;
  problems: ComponentProps<typeof Form>['problems'];
  submitLabel: string;
  busyLabel: string;
  onSubmit: () => void;
  demo?: { label: string; request: Request; onStart: () => void };
  otherPage: { question: string; to: string; label: string };
  children: ReactNode;
}

// The form of the Login and Register pages: the title, the fields (children), the button and the link to the other page.
// request: what useRequest gives for sending it. refusals: the field that an answer of the server is about, by its code
// ({ EMAIL_TAKEN: 'email' }); any other answer stands above the button. problems and onSubmit: see Form.
// demo: the second way in, beside the button. It has a request of its own, so somebody can log in while the demo starts.
// otherPage: { question, to, label } ("New to Ledgerling?", "Create an account").
export default function AuthForm(props: AuthFormProps) {
  const { title, subtitle, request, refusals, problems, submitLabel, busyLabel, onSubmit, demo, otherPage, children } = props;
  const waking = useSceneWaiting(request.busy || Boolean(demo?.request.busy));
  const refused = refusals[request.errorCode];
  const other = (refused ? '' : request.error) || demo?.request.error;

  return (
    <Form
      className={styles.form}
      problems={problems}
      refused={refused ? { [refused]: request.error } : undefined}
      onSubmit={onSubmit}
      onChange={() => request.setError('')}
    >
      <div>
        <PageTitle>{title}</PageTitle>
        <p className={styles.subtitle}>{subtitle}</p>
      </div>

      {children}

      {other && <Alert>{other}</Alert>}

      <div className={styles.ways}>
        <Button type="submit" disabled={request.busy}>
          {request.busy ? busyLabel : submitLabel}
        </Button>
        {demo && (
          <Button variant="secondary" disabled={demo.request.busy} onClick={demo.onStart}>
            {demo.label}
          </Button>
        )}
      </div>

      <WakingText {...waking} />

      <p className={styles.switch}>
        {otherPage.question}{' '}
        <Link to={otherPage.to} className={styles.link}>
          {otherPage.label}
        </Link>
      </p>
    </Form>
  );
}
