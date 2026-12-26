// The part of React that the React Compiler writes into the components (utils/compilerMemory.ts)
declare module 'react/compiler-runtime' {
  export function c(size: number): unknown[];
}

// A part of the texts of one language (scripts/localeParts.js)
declare module '*.json?part=shared' {
  const texts: Record<string, unknown>;
  export default texts;
}
