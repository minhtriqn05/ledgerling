import type { ReactNode } from 'react';
import GlassObject from '../GlassObject/GlassObject.tsx';
import type { ObjectName } from '../GlassObject/objects.ts';
import styles from './Doorway.module.css';

// What stands in front of the valley before somebody is in: large words, a glass thing over them, and the card with the form (children)
export default function Doorway({ title, object = 'coin', children }: { title: string; object?: ObjectName; children: ReactNode }) {
  return (
    <div className={styles.door}>
      <h1 className={styles.title}>{title}</h1>
      <GlassObject name={object} className={styles.object} />
      <div className={styles.card}>{children}</div>
    </div>
  );
}
