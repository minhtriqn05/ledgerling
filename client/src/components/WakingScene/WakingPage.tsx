import { useWaking } from '../../hooks/useWaking.ts';
import LoadingState from '../LoadingState/LoadingState.tsx';
import Logo from '../Logo/Logo.tsx';
import WakingScene from './WakingScene.tsx';
import WakingText from './WakingText.tsx';
import styles from './WakingPage.module.css';

// While the stored session is checked, before any page shows. When the server was asleep, the wait becomes a night over the
// terraces that turns into morning.
export default function WakingPage() {
  const waking = useWaking(true);
  if (!waking.asleep) return <LoadingState fullScreen />;
  return (
    <main id="main" className={styles.page} data-tone="noir">
      <WakingScene {...waking} />
      <div className={styles.words}>
        <Logo size={96} showName={false} />
        <WakingText {...waking} />
      </div>
    </main>
  );
}
