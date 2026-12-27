import 'react';

// style={{ '--tone': color }}: a component hands a value to its stylesheet through a variable of CSS
declare module 'react' {
  interface CSSProperties {
    [variable: `--${string}`]: string | number | undefined;
  }
}
