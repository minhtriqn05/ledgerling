import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Problems } from './useField.js';
import styles from './Form.module.css';

const NOTHING_WRONG = {};

// The first wrong field gets the focus, and is shown together with its message
function goToFirstProblem(form) {
  const field = form.querySelector('[data-wrong]');
  field?.querySelector('input, button')?.focus();
  // jsdom has no scrollIntoView
  field?.scrollIntoView?.({ block: 'nearest' });
}

// Every form of the app. Nobody hears what is wrong before trying to send it. Then each wrong field says so below itself, and
// its message goes away as soon as the field is right.
// problems: a message for each wrong field, by its name: { name: 'Please enter a name.', amount: '' }. The names are those of
// the fields inside (useField.js): a message whose name no field has would never be seen.
// onSubmit() runs only when nothing is wrong; the server checks everything again. Any other prop goes to the <form>.
export default function Form({ problems = NOTHING_WRONG, onSubmit, className = '', children, ...rest }) {
  const formRef = useRef(null);
  const [tried, setTried] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    if (Object.values(problems).some(Boolean)) {
      // The messages are on the screen before the first one is looked for
      flushSync(() => setTried(true));
      goToFirstProblem(formRef.current);
      return;
    }
    // A form that stays open is empty again after it was saved: that is nothing wrong
    setTried(false);
    onSubmit();
  }

  return (
    // noValidate: the messages of the browser follow the language of the browser, not the one of the app
    <form ref={formRef} className={`${styles.form} ${className}`} onSubmit={handleSubmit} noValidate {...rest}>
      <Problems value={tried ? problems : NOTHING_WRONG}>{children}</Problems>
    </form>
  );
}
