// Reads a CSS variable of src/styles, e.g. cssVar('--color-income') -> '#0d9488', for what CSS cannot do by itself: a canvas,
// the picker of a color, a width to count with.
export function cssVar(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
