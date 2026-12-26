import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { LazyMotion, MotionConfig } from 'motion/react';
import { loadSavedLanguage } from './i18n/index.js';
import { loadFirstPage } from './config/pages.js';
import './utils/installPrompt.js';
import { watchServiceWorkerUpdates } from './utils/swUpdate.js';
import { pauseDecorationsWhenIdle } from './utils/idleDecorations.js';
import { reloadWhenCodeFails } from './utils/codeReload.js';
import { ignoreStrayClicks } from './utils/strayClicks.js';
import { within } from './utils/within.js';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary/ErrorBoundary.jsx';
import { getMotionFeatures, loadMotion } from './components/Motion/motionCode.js';
import { AuthProvider } from './context/AuthContext.jsx';
import { keepAnswers, restoreAnswers } from './data/storage.js';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/global.css';

// A "data router" around the whole app: useBlocker (ask before leaving a form with unsaved changes) only works in one.
// The routes themselves stay in App.jsx, below this one catch-all route.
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

// A new deploy shows after one reload, also in the installed app (utils/swUpdate.js)
watchServiceWorkerUpdates();

// A page that nobody touches stops its endless decorations, so it costs almost no processor time (utils/idleDecorations.js)
pauseDecorationsWhenIdle();

// A page whose code could not be downloaded is loaded again by itself (utils/codeReload.js)
reloadWhenCodeFails();

// The second click of a double click does not press what the first one has uncovered (utils/strayClicks.js)
ignoreStrayClicks();

// How long the first screen waits for the code of its page. After that it says that the page is loading.
const LONGEST_WAIT_MS = 500;

// A language other than English is downloaded first (see i18n/index.js), so the first screen is already in it. The numbers of
// the last visit are read at the same time (data/storage.js): the first screen has them, also while the server still sleeps.
Promise.all([loadSavedLanguage(), restoreAnswers(), within(LONGEST_WAIT_MS, loadFirstPage())]).then(() => {
  keepAnswers();
  createRoot(document.getElementById('root')).render(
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
