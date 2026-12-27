import { useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { flushWhenPossible } from '../../outbox/sender.ts';
import { keepOutboxTidy } from '../../outbox/tidy.ts';

// Sends what waits on this device, as long as somebody is signed in. A new token starts it again: the session was over.
export function useOutboxSender() {
  const { token } = useAuth();
  useEffect(() => (token ? flushWhenPossible() : undefined), [token]);
  useEffect(keepOutboxTidy, []);
}
