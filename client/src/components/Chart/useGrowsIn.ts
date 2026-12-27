import { useEffect, useState } from 'react';
import { useStill } from '../Motion/useStill.ts';

// The charts that grew in since the app was opened, by name
const drawn = new Set<string>();

// Whether a chart grows in now: only the first time it is seen. When somebody comes back to its page it is simply there, and
// numbers that change are there at once. For somebody who wants less motion it never moves.
// name: one for every chart of the app.
export function useGrowsIn(name: string) {
  const still = useStill();
  const [first] = useState(() => !drawn.has(name));

  useEffect(() => {
    drawn.add(name);
  }, [name]);

  return first && !still;
}
