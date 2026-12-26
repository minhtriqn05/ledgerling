import { useEffect, useRef } from 'react';

// A checkbox of the selection: it ticks one row, or all of them. mixed: a dash, when only some rows are ticked.
export default function SelectionBox({ label, checked, mixed = false, onChange }) {
  const ref = useRef(null);
  // `indeterminate` is a property of the element, not an HTML attribute, so it is set here
  useEffect(() => {
    ref.current.indeterminate = mixed;
  }, [mixed]);

  return <input ref={ref} type="checkbox" aria-label={label} checked={checked} onChange={(event) => onChange(event.target.checked)} />;
}
