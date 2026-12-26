import { useState } from 'react';

// The fields of a form in one object: const [fields, change] = useFields(() => startFields(goal));
// change({ note: 'Lunch' }) changes one or more of them and leaves the others alone.
export function useFields(startFields) {
  const [fields, setFields] = useState(startFields);
  const change = (changes) => setFields((before) => ({ ...before, ...changes }));
  return [fields, change];
}
