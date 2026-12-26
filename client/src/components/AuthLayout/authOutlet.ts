import { useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { AWAKE, type Waking } from '../../hooks/useWaking.ts';

export interface AuthOutlet {
  waking: Waking;
  setWaiting: (waiting: boolean) => void;
}

// A form beside the scene tells it that it waits for the server, and hears whether the server is waking up
export function useSceneWaiting(waiting: boolean) {
  const outlet = useOutletContext<AuthOutlet | null>();
  const tell = outlet?.setWaiting;

  useEffect(() => {
    tell?.(waiting);
    return () => tell?.(false);
  }, [tell, waiting]);

  return outlet?.waking ?? AWAKE;
}
