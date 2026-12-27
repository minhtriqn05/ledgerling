import { StrictMode } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { LazyMotion, MotionConfig } from 'motion/react';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary/ErrorBoundary.tsx';
import { getMotionFeatures, loadMotion } from './components/Motion/motionCode.ts';
import { AuthProvider } from './context/AuthContext.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { ToastProvider } from './context/ToastContext.tsx';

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

// Everything React draws. The browser (main.tsx) and the build (prerender.tsx) start from the same tree, or the browser could not
// take over what the build has drawn.
export default function Root() {
  return (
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
}
