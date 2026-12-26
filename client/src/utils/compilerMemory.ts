import { c as reactMemory } from 'react/compiler-runtime';

// The React Compiler remembers what each component has worked out, and works it out again only when something the component
// was given has changed. Three things it cannot see: formatVnd() and the other helpers read the language by themselves,
// cssVar() reads the colors of the theme, todayInput() reads the clock. Whoever changes one of them calls forgetDrawn():
// every component then works everything out anew the next time it is drawn. That is always allowed, the memory is only there
// to save time.
//
// The compiled components take their memory from here and not from React itself: scripts/reactPlugins.js sees to it.
const EMPTY = Symbol.for('react.memo_cache_sentinel'); // how the compiler marks a place that holds nothing yet

let edition = 0;
export function forgetDrawn() {
  edition += 1;
}

// `size` places for a component, as React's own function gives them, and one more for the edition they belong to
export function c(size: number) {
  const memory = reactMemory(size + 1);
  if (memory[size] !== edition) {
    memory.fill(EMPTY, 0, size);
    memory[size] = edition;
  }
  return memory;
}
