import type { ComponentProps, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Alert from '../../components/Alert/Alert.tsx';
import Doorway from '../../components/AuthLayout/Doorway.tsx';
import { useSceneWaiting } from '../../components/AuthLayout/authOutlet.ts';
import Button from '../../components/Button/Button.tsx';
import Form from '../../components/Form/Form.tsx';
import type { ObjectName } from '../../components/GlassObject/objects.ts';
import WakingText from '../../components/WakingScene/WakingText.tsx';
import type { useRequest } from '../../hooks/useRequest.ts';
import styles from './AuthForm.module.css';

type Request = ReturnType<typeof useRequest>;

interface AuthFormProps {
  title: string;
  text?: string;
  object?: ObjectName;
  request: Request;
  refusals: Record<string, string>;
  problems: ComponentProps<typeof Form>['problems'];
  submitLabel: string;
  busyLabel: string;
  onSubmit: () => void;
  demo?: { label: string; request: Request; onStart: () => void };
  links: { to: string; label: string }[];
  children: ReactNode;
}

// The words and the form of a page in front of the app: the fields (children), the button and the links to the other pages.
// request: what useRequest gives for sending it. refusals: the field that an answer of the server is about, by its code
// ({ EMAIL_TAKEN: 'email' }); any other answer stands above the button. problems and onSubmit: see Form.
// demo: the second way in, below the button. It has a request of its own, so somebody can log in while the demo starts.
export default function AuthForm(props: AuthFormProps) {
  const { title, text, object, request, refusals, problems, submitLabel, busyLabel, onSubmit, demo, links, children } = props;
  const waking = useSceneWaiting(request.busy || Boolean(demo?.request.busy));
  const refused = refusals[request.errorCode];
  const other = (refused ? '' : request.error) || demo?.request.error;

  return (
    <Doorway title={title} object={object}>
      <Form
        className={styles.form}
        problems={problems}
        refused={refused ? { [refused]: request.error } : undefined}
        onSubmit={onSubmit}
        onChange={() => request.setError('')}
      >
        {text && <p>{text}</p>}
        {children}
        {other && <Alert>{other}</Alert>}

        <div className={styles.ways}>
          <Button type="submit" block disabled={request.busy}>
            {request.busy ? busyLabel : submitLabel}
          </Button>
          {demo && (
            <Button block variant="secondary" disabled={demo.request.busy} onClick={demo.onStart}>
              {demo.label}
            </Button>
          )}
        </div>

        <WakingText {...waking} />

        <p className={styles.links}>
          {links.map(({ to, label }) => (
            <Link key={to} to={to}>
              {label}
            </Link>
          ))}
        </p>
      </Form>
    </Doorway>
  );
}
