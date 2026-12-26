import { useRef, useState, type ComponentProps, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { Problems, type FieldProblems } from './useField.ts';
import styles from './Form.module.css';

const NOTHING_WRONG: FieldProblems = {};

// A field that is right must not hide what the server says about it
const withMessage = (problems: FieldProblems) => Object.fromEntries(Object.entries(problems).filter(([, message]) => message));

// The first wrong field gets the focus, and is shown together with its message
function goToFirstProblem(form: HTMLFormElement) {
  const field = form.querySelector('[data-wrong]');
  field?.querySelector<HTMLElement>('input, button')?.focus();
  // jsdom has no scrollIntoView
  field?.scrollIntoView?.({ block: 'nearest' });
}

// Every form of the app. Nobody hears what is wrong before trying to send it. Then each wrong field says so below itself, and
// its message goes away as soon as the field is right.
// problems: a message for each wrong field, by its name: { name: 'Please enter a name.', amount: '' }. The names are those of
// the fields inside (useField.ts): a message whose name no field has would never be seen.
// refused: the same for what the server found wrong; it is there as soon as the server has answered.
// onSubmit() runs only when nothing is wrong; the server checks everything again. Any other prop goes to the <form>.
interface FormProps extends Omit<ComponentProps<'form'>, 'onSubmit'> {
  problems?: FieldProblems;
  refused?: FieldProblems;
  onSubmit: () => void;
}

export default function Form({ problems = NOTHING_WRONG, refused, onSubmit, className = '', children, ...rest }: FormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [tried, setTried] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (Object.values(problems).some(Boolean)) {
      // The messages are on the screen before the first one is looked for
      flushSync(() => setTried(true));
      goToFirstProblem(formRef.current!);
      return;
    }
    // A form that stays open is empty again after it was saved: that is nothing wrong
    setTried(false);
    onSubmit();
  }

  return (
    // noValidate: the messages of the browser follow the language of the browser, not the one of the app
    <form ref={formRef} className={`${styles.form} ${className}`} onSubmit={handleSubmit} noValidate {...rest}>
      <Problems value={{ ...refused, ...(tried ? withMessage(problems) : undefined) }}>{children}</Problems>
    </form>
  );
}
