import { createRoot, hydrateRoot } from 'react-dom/client';
import { loadSavedLanguage } from './i18n/index.ts';
import { loadFirstPage } from './config/pages.ts';
import './utils/installPrompt.ts';
import { watchServiceWorkerUpdates } from './utils/swUpdate.ts';
import { pauseDecorationsWhenIdle } from './utils/idleDecorations.ts';
import { reloadWhenCodeFails } from './utils/codeReload.ts';
import { watchKeyboard } from './utils/keyboardRoom.ts';
import { ignoreStrayClicks } from './utils/strayClicks.ts';
import { watchTextScale } from './utils/textScale.ts';
import { within } from './utils/within.ts';
import Root from './Root.tsx';
import { keepAnswers, restoreAnswers } from './data/storage.ts';
import { openOutbox } from './outbox/outbox.ts';
import './styles/fonts.css';
import './styles/palette.css';
import './styles/tokens.css';
import './styles/parts.css';
import './styles/global.css';
import './styles/modes.css';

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

// Letters that the browser draws larger than written (utils/textScale.ts)
watchTextScale();

// How long the first screen waits for the code of its page. After that it says that the page is loading.
const LONGEST_WAIT_MS = 500;

// The build has drawn the landing page and the pages of text already (scripts/pagesInAdvance.js). React takes them over as they are,
// as soon as it has their code, however long that takes: before that it would draw them a second time, under the finger of the visitor.
// The mark is gone when this visitor sees something else: another language, or the app.
const root = document.getElementById('root')!; // index.html has it
const isDrawn = root.hasAttribute('data-drawn');
const firstPage = isDrawn ? loadFirstPage() : within(LONGEST_WAIT_MS, loadFirstPage());

// A language other than English is downloaded first (see i18n/index.ts), so the first screen is already in it. The numbers of
// the last visit are read at the same time (data/storage.ts): the first screen has them, also while the server still sleeps.
Promise.all([loadSavedLanguage(), restoreAnswers(), within(LONGEST_WAIT_MS, openOutbox()), firstPage]).then(() => {
  keepAnswers();
  if (isDrawn) hydrateRoot(root, <Root />);
  else createRoot(root).render(<Root />);
});
