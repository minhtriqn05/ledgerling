import type { ReactNode } from 'react';
import styles from './Facts.module.css';

// What is known about one thing, a name and its value on each line: <Facts><Fact name="Wallet">Cash</Fact></Facts>
export default function Facts({ children }: { children: ReactNode }) {
  return <dl className={styles.facts}>{children}</dl>;
}

interface FactProps {
  name: ReactNode;
  tone?: 'income';
  testId?: string;
  children: ReactNode;
}

export function Fact({ name, tone, testId, children }: FactProps) {
  return (
    <div>
      <dt>{name}</dt>
      <dd data-tone={tone} data-testid={testId}>
        {children}
      </dd>
    </div>
  );
}
