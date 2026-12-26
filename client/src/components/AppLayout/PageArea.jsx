import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import LoadingState from '../LoadingState/LoadingState.jsx';
import { EASE_OUT } from '../Motion/ease.js';

// The sections of Settings share one page: the menu next to them must not fade when another one opens
const keyOf = (pathname) => (pathname.startsWith('/settings') ? '/settings' : pathname);

// The open page. A short fade and a slide when another page opens. No exit animation: the new page is there at once.
// Another reloadKey makes React build the page again, so it loads its data again.
export default function PageArea({ reloadKey }) {
  const { pathname } = useLocation();
  const reduced = useReducedMotion();
  return (
    <motion.div
      key={keyOf(pathname)}
      initial={reduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE_OUT }}
    >
      {/* The page is downloaded the first time it opens (see App.jsx); the sidebar stays on screen meanwhile */}
      <Suspense fallback={<LoadingState spacious />}>
        <Outlet key={reloadKey} />
      </Suspense>
    </motion.div>
  );
}
