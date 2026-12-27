import { useEffect, useRef } from 'react';

// A mouse that only passes over a link does not stay this long
export const REST_MS = 80;

// Handlers for a link or a button whose target should be there by the time of the click: getReady() runs when the mouse rests
// on it or it gets the focus, and at once when it is pressed.
//   <NavLink to={path} {...useGetReady(() => getPageReady(path))}>
export function useGetReady(getReady: () => unknown) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => cancel, []);

  function soon() {
    cancel();
    timer.current = setTimeout(getReady, REST_MS);
  }

  function now() {
    cancel();
    getReady();
  }

  return { onPointerEnter: soon, onPointerLeave: cancel, onFocus: soon, onBlur: cancel, onPointerDown: now };
}
