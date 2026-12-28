import { useMediaQuery } from '../../hooks/useMediaQuery.ts';
import type { DialogFrameProps } from './Dialog.tsx';

// The width under which a dialog is a sheet at the bottom of the screen (the same number is in Modal.module.css)
const PHONE = '(max-width: 700px)';
const SHEET_MOTION = { from: { y: '100%' }, rest: { y: 0 }, to: { y: '100%' }, enter: 0.36, exit: 0.22 };

// On a phone every dialog comes from the bottom, where the thumb is, whatever it is on a wide screen
export function useSheet(wide: DialogFrameProps['panelMotion']) {
  const sheet = useMediaQuery(PHONE);
  return { sheet, panelMotion: sheet ? SHEET_MOTION : wide };
}
