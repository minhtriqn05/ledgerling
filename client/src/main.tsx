import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { LazyMotion, MotionConfig } from 'motion/react';
import { loadSavedLanguage } from './i18n/index.ts';
import { loadFirstPage } from './config/pages.ts';
import './utils/installPrompt.ts';
import { watchServiceWorkerUpdates } from './utils/swUpdate.ts';
import { pauseDecorationsWhenIdle } from './utils/idleDecorations.ts';
import { reloadWhenCodeFails } from './utils/codeReload.ts';
import { watchKeyboard } from './utils/keyboardRoom.ts';
import { ignoreStrayClicks } from './utils/strayClicks.ts';
import { within } from './utils/within.ts';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary/ErrorBoundary.tsx';
import { getMotionFeatures, loadMotion } from './components/Motion/motionCode.ts';
import { AuthProvider } from './context/AuthContext.tsx';
import { keepAnswers, restoreAnswers } from './data/storage.ts';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { ToastProvider } from './context/ToastContext.tsx';
import './styles/fonts.css';
import './styles/palette.css';
import './styles/tokens.css';
import './styles/parts.css';
import './styles/global.css';
import './styles/modes.css';

// A "data router" around the whole app: useBlocker (ask before leaving a form with unsaved changes) only works in one.
// The routes themselves stay in App.tsx, below this one catch-all route.
// ErrorBoundary is inside the route, because a data router would otherwise catch the error with its own page.
const router = createBrowserRouter([
  {
    path: '*',
    element: (
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    ),
  },
]);

// A new deploy shows after one reload, also in the installed app (utils/swUpdate.ts)
watchServiceWorkerUpdates();

// A page that nobody touches stops its endless decorations, so it costs almost no processor time (utils/idleDecorations.ts)
pauseDecorationsWhenIdle();

// A page whose code could not be downloaded is loaded again by itself (utils/codeReload.ts)
reloadWhenCodeFails();

// The second click of a double click does not press what the first one has uncovered (utils/strayClicks.ts)
ignoreStrayClicks();

// The keyboard of a phone never lies over the field somebody types in (utils/keyboardRoom.ts)
watchKeyboard();

// How long the first screen waits for the code of its page. After that it says that the page is loading.
const LONGEST_WAIT_MS = 500;

// A language other than English is downloaded first (see i18n/index.ts), so the first screen is already in it. The numbers of
// the last visit are read at the same time (data/storage.ts): the first screen has them, also while the server still sleeps.
Promise.all([loadSavedLanguage(), restoreAnswers(), within(LONGEST_WAIT_MS, loadFirstPage())]).then(() => {
  keepAnswers();
  createRoot(document.getElementById('root')!).render( // index.html has it
    <StrictMode>
      {/* The small build of the library: components move with m.div (motion/react-m). `strict` refuses the large motion.div.
          reducedMotion="user": they follow the prefers-reduced-motion setting of the system */}
      <LazyMotion features={getMotionFeatures() ?? loadMotion} strict>
        <MotionConfig reducedMotion="user">
          <ThemeProvider>
            <AuthProvider>
              <ToastProvider>
                <RouterProvider router={router} />
              </ToastProvider>
            </AuthProvider>
          </ThemeProvider>
        </MotionConfig>
      </LazyMotion>
    </StrictMode>
  );
});
