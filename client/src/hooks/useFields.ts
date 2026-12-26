import { useState } from 'react';

// The fields of a form in one object: const [fields, change] = useFields(() => startFields(goal));
// change({ note: 'Lunch' }) changes one or more of them and leaves the others alone.
export function useFields<Fields extends object>(startFields: () => Fields) {
  const [fields, setFields] = useState(startFields);
  const change = (changes: Partial<Fields>) => setFields((before) => ({ ...before, ...changes }));
  return [fields, change] as const;
}
