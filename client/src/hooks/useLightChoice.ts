import { useSyncExternalStore } from 'react';
import { updatePreferences } from '../api/users.ts';
import { getErrorMessage } from '../api/client.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { chooseLight, chosenLight, onLightChange, type SceneLight } from '../utils/sceneLight.ts';

// Choosing the light over the scenes, shared by Settings and More. Like the theme (useThemeChoice) it changes at once, is kept on
// this device and on the account, and comes back when the account cannot be reached. The demo account is shared, so there the device
// alone keeps it.
export function useLightChoice() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const light = useSyncExternalStore(onLightChange, chosenLight);

  async function choose(next: SceneLight) {
    if (next === light) return;
    chooseLight(next);
    if (user?.isDemo) return;
    try {
      updateUser(await updatePreferences({ daylight: next }));
    } catch (err) {
      chooseLight(light);
      toast.error(getErrorMessage(err));
    }
  }

  return { light, choose };
}
