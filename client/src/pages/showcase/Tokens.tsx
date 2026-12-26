import Row from './Row.tsx';
import styles from './Tokens.module.css';

const SURFACES = ['bg', 'surface', 'surface-raised', 'surface-muted', 'surface-hover', 'input'];
const WORDS = ['text', 'text-secondary', 'text-muted', 'primary-text', 'income-text', 'expense-text', 'warning-text', 'danger-text'];
const FILLS = ['primary', 'income', 'expense', 'warning', 'danger', 'border-strong'];
const SIZES = ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl'];
const CORNERS = ['xs', 'sm', 'md', 'tile', 'lg', 'xl', 'full'];

const Swatches = ({ names }: { names: string[] }) =>
  names.map((name) => (
    <span key={name} className={styles.swatch}>
      <i style={{ background: `var(--color-${name})` }} />
      {name}
    </span>
  ));

export default function Tokens() {
  return (
    <>
      <Row name="Surfaces">
        <Swatches names={SURFACES} />
      </Row>
      <Row name="Fills">
        <Swatches names={FILLS} />
      </Row>
      <Row name="Words">
        {WORDS.map((name) => (
          <span key={name} style={{ color: `var(--color-${name})` }}>
            {name}
          </span>
        ))}
      </Row>
      <Row name="Type">
        {SIZES.map((name) => (
          <span key={name} style={{ fontSize: `var(--font-size-${name})` }}>
            {name} 1.250.000đ
          </span>
        ))}
      </Row>
      <Row name="Corners">
        {CORNERS.map((name) => (
          <span key={name} className={styles.swatch}>
            <i style={{ borderRadius: `var(--radius-${name})` }} />
            {name}
          </span>
        ))}
      </Row>
    </>
  );
}
