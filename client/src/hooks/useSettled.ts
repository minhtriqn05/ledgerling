import { useEffect, useState } from 'react';

// The value once it has stayed the same for a moment, for a question that costs a request: a finger that slides over a month of
// columns asks only about the day it stops at.
export function useSettled<Value>(value: Value, ms = 200) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    if (value === settled) return undefined;
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, settled, ms]);
  return settled;
}
