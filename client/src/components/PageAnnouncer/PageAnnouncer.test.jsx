import { afterEach, describe, expect, it } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import PageAnnouncer from './PageAnnouncer.tsx';

const start = window.location.pathname;

function openPage(path, title) {
  window.history.pushState(null, '', path);
  document.title = title;
}

afterEach(() => {
  window.history.replaceState(null, '', start);
  document.title = '';
});

describe('PageAnnouncer', () => {
  it('says the name of a page that opens', async () => {
    render(<PageAnnouncer />);

    openPage('/wallets', 'Wallets · Ledgerling');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Wallets · Ledgerling'));

    openPage('/budgets', 'Budgets · Ledgerling');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Budgets · Ledgerling'));
  });

  it('waits for the new title when something else in the head changes first', async () => {
    document.title = 'Dashboard · Ledgerling';
    render(<PageAnnouncer />);

    window.history.pushState(null, '', '/wallets');
    const code = document.head.appendChild(document.createElement('link'));
    await act(() => new Promise((resolve) => { setTimeout(resolve, 0); }));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    document.title = 'Wallets · Ledgerling';
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Wallets · Ledgerling'));
    code.remove();
  });

  it('is silent about the first page, and when only the title of the same page changes', async () => {
    render(<PageAnnouncer />);

    document.title = 'Dashboard · Ledgerling';
    await act(() => new Promise((resolve) => { setTimeout(resolve, 0); }));

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
