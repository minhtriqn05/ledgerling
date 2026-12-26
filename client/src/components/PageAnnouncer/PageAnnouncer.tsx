import { useEffect, useRef, useState } from 'react';
import SrOnly from '../SrOnly/SrOnly.tsx';

// Says the name of the page that has opened. The browser does it when a page loads; here pages change without loading, and a
// screen reader would stay silent. Every page writes its name in the title of the tab (hooks/useDocumentTitle.ts), some a
// moment later than others, so the title is what this waits for: the code of the page changes the head as well, before there is
// a new title. The first page is left to the browser.
export default function PageAnnouncer() {
  const [name, setName] = useState('');
  const last = useRef({ pathname: window.location.pathname, title: document.title });

  useEffect(() => {
    const observer = new MutationObserver(() => {
      const { title } = document;
      const { pathname } = window.location;
      if (title === last.current.title) return;
      const isNewPage = pathname !== last.current.pathname;
      last.current = { pathname, title };
      if (isNewPage) setName(title);
    });
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, []);

  return (
    <SrOnly role="status" data-testid="page-name">
      {name}
    </SrOnly>
  );
}
