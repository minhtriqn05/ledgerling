import { MIN_PASSWORD } from './validators.ts';

function newPasswordProblem(next: string, current: string) {
  if (next.length < MIN_PASSWORD) return 'settings.password.tooShort';
  if (next.length > 72) return 'errors.PASSWORD_TOO_LONG';
  return next === current ? 'errors.PASSWORD_UNCHANGED' : '';
}

// Basic checks for the "Change password" form: the translation key of the problem of each field, '' when it is right.
// The server checks again (and also refuses a wrong current password).
export function passwordChangeProblems({ current, next, confirm }: { current: string; next: string; confirm: string }) {
  return {
    current: current ? '' : 'settings.password.enterCurrent',
    next: newPasswordProblem(next, current),
    confirm: next === confirm ? '' : 'settings.password.mismatch',
  };
}
