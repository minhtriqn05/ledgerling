import styles from './StatusDot.module.css';

// The small dot before a status in words. It only repeats what the text already says, so color is never the only signal.
// tone: 'income' (all is well) or 'expense' (something is wrong); without one it is grey. glow: a soft light around it.
export default function StatusDot({ tone, glow = false }: { tone?: 'income' | 'expense'; glow?: boolean }) {
  return <span className={`${styles.dot} ${glow ? styles.glow : ''}`} data-hue={tone} aria-hidden="true" />;
}
