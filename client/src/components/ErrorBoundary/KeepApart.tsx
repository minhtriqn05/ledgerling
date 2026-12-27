import { Children, type ReactNode } from 'react';
import CardFailed from './CardFailed.tsx';
import ErrorBoundary from './ErrorBoundary.tsx';

// Cards side by side that have nothing to do with each other: when one of them fails, only its place says so, with a button
// that tries again. Without this the whole page would be gone (PageArea.tsx). It adds no element of its own.
export default function KeepApart({ children }: { children: ReactNode }) {
  return Children.map(children, (card) => card && <ErrorBoundary as={CardFailed}>{card}</ErrorBoundary>);
}
