import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';

const DURATION_MS = 400;
const easeOut = (part: number) => 1 - (1 - part) ** 3;

// A number that runs to its new value when it changes (the Dashboard amounts), so the eye sees what a new transaction did.
//   <CountUp value={1250000} format={formatVnd} />   format turns the number into the text to show.
// The first number is simply there, and with prefers-reduced-motion every one is.
export default function CountUp({ value, format }: { value: number; format: (value: number) => ReactNode }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const now = useRef(value);

  useEffect(() => {
    const first = now.current;
    if (first === value) return undefined;
    const start = performance.now();
    let frame: number | null = null;
    function draw(time: number) {
      const part = Math.min(Math.max(time - start, 0) / DURATION_MS, 1);
      now.current = Math.round(first + (value - first) * easeOut(part));
      setShown(now.current);
      if (part < 1) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame!); // asked for just above
  }, [value]);

  return format(reduced ? value : shown);
}
