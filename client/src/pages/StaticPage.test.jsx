import { afterEach, describe, expect, it } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import StaticPage from './StaticPage.tsx';
import { REPO_URL } from '../config/links.ts';
import i18n from '../i18n/index.ts';
import { LANGUAGES } from '../i18n/languages.ts';

const renderPage = (page) =>
  render(
    <MemoryRouter>
      <StaticPage page={page} />
    </MemoryRouter>
  );

afterEach(() => act(() => i18n.changeLanguage('en')));

describe('StaticPage', () => {
  it.each([
    ['about', 3],
    ['privacy', 4],
    ['terms', 3],
  ])('has a title, a first sentence and %s its sections', (page, count) => {
    renderPage(page);

    const main = within(screen.getByRole('main'));
    expect(main.getByRole('heading', { level: 1 })).not.toBeEmptyDOMElement();
    expect(main.getAllByRole('heading', { level: 2 })).toHaveLength(count);
  });

  it('links the source code from the About page in every language', async () => {
    renderPage('about');

    for (const { code } of LANGUAGES) {
      await act(() => i18n.changeLanguage(code));
      const main = screen.getByRole('main');
      expect(main.querySelector(`a[href="${REPO_URL}"]`), code).not.toBeNull();
      // The words around it are text: no tag of the translation is left in them
      expect(main.textContent, code).not.toMatch(/<\/?a>/);
    }
  });
});
