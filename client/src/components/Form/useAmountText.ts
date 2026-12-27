import { useState } from 'react';
import { amountOf, needsMath } from '../../utils/amountMath.ts';
import { formatNumber } from '../../utils/format.ts';

const MAX_DIGITS = 12; // the biggest amount the API takes (utils/validators.ts)

// The text in the box for an amount. value and onChange hold the digits only. A usual amount is written with its dots while it
// is typed. "45k+30k" stays as it is typed, and onChange already hears 75000; accept() (Enter, or leaving the box) puts the
// result in its place.
export function useAmountText(value: string, onChange: (digits: string) => void) {
  const [sum, setSum] = useState<string | null>(null);
  const result = sum === null ? null : amountOf(sum);

  function type(text: string) {
    if (!needsMath(text)) {
      setSum(null);
      onChange(text.replace(/\D/g, '').slice(0, MAX_DIGITS));
      return;
    }
    setSum(text);
    const next = amountOf(text);
    onChange(next === null ? '' : String(next));
  }

  // true when there was a sum to put in place
  function accept() {
    if (result === null) return false;
    setSum(null);
    return true;
  }

  const digits = value ? formatNumber(Number(value)) : '';
  return { text: sum ?? digits, result, type, accept };
}
