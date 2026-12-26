import { useReducedMotion } from 'motion/react';
import { getMotionFeatures } from './motionCode.ts';

// Should something simply be there, without a movement? Yes for a person who prefers that (prefers-reduced-motion), and yes
// while the code that moves things is still on its way: a part that waits for it would stay at the start of its movement,
// which is invisible.
export function useStill() {
  const reduced = useReducedMotion();
  return reduced || getMotionFeatures() === null;
}
