import Dialog from '../Dialog/Dialog.jsx';
import styles from './Drawer.module.css';

const PANEL_MOTION = { from: { x: '100%' }, rest: { x: 0 }, to: { x: '100%' }, enter: 0.32, exit: 0.22 };

// A panel that slides in from the right, over a dimmed page (see Dialog for the keyboard, the focus and the closing
// animation). `above` is shown at the top of the panel, over the title (the breadcrumb of the page: it is behind the
// dimmed area otherwise, where it could not be clicked).
export default function Drawer(dialog) {
  return <Dialog className={styles.overlay} panelClassName={styles.panel} panelMotion={PANEL_MOTION} data-testid="drawer" {...dialog} />;
}
