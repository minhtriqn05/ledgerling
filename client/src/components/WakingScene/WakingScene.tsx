import type { Waking } from '../../hooks/useWaking.ts';
import Scene from '../Scene/Scene.tsx';

// The terraces of this hour. While the server wakes up it is night there, and the morning comes with the seconds that pass.
export default function WakingScene({ asleep, progress }: Waking) {
  if (!asleep) return <Scene side="below" panel />;
  return (
    <>
      <Scene side="below" panel light="night" />
      <Scene side="below" panel light="dawn" shown={progress} />
    </>
  );
}
