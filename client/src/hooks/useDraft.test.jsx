import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '../context/ToastContext.tsx';
import { forgetAnswers, keepAnswersOf } from '../data/storage.ts';
import { dropDrafts } from '../utils/drafts.ts';
import { useDraftFields } from './useDraft.ts';

function Note({ saving = false }) {
  const [fields, change] = useDraftFields('note.new', () => ({ note: '', tag: 'food' }), saving);
  return (
    <label>
      Note
      <input value={fields.note} onChange={(event) => change({ note: event.target.value })} />
      <output>{fields.tag}</output>
    </label>
  );
}

const form = (props) => (
  <ToastProvider>
    <Note {...props} />
  </ToastProvider>
);
const open = () => render(form());
const box = () => screen.getByLabelText(/Note/);

// The page is loaded again: everything in memory is gone, nothing was closed in an orderly way
function reload(view) {
  const kept = { ...sessionStorage };
  view.unmount();
  Object.entries(kept).forEach(([key, value]) => sessionStorage.setItem(key, value));
}

// So long it takes until a request that failed counts as failed (utils/drafts.ts)
const aMoment = () => new Promise((resolve) => setTimeout(resolve, 600));

beforeEach(() => {
  keepAnswersOf('user-1');
  localStorage.setItem('token', 'a-token');
});
afterEach(async () => {
  await forgetAnswers();
  localStorage.clear();
  sessionStorage.clear();
});

describe('a form that keeps what was typed', () => {
  it('has it again after the page was loaded again, and says so', async () => {
    const view = open();
    await userEvent.type(box(), 'Lunch with Nam');
    reload(view);

    open();
    expect(box()).toHaveValue('Lunch with Nam');
    expect(screen.getByText('What you were typing is still here.')).toBeInTheDocument();
  });

  it('starts again when somebody asks for it', async () => {
    const view = open();
    await userEvent.type(box(), 'Lunch');
    reload(view);

    open();
    await userEvent.click(screen.getByRole('button', { name: 'Start again' }));
    expect(box()).toHaveValue('');
  });

  it('is empty after it was closed', async () => {
    const view = open();
    await userEvent.type(box(), 'Lunch');
    view.unmount();

    open();
    expect(box()).toHaveValue('');
    expect(screen.queryByText('What you were typing is still here.')).not.toBeInTheDocument();
  });

  it('keeps it when the session ends in the middle of the form', async () => {
    const view = open();
    await userEvent.type(box(), 'Lunch');
    localStorage.removeItem('token');
    view.unmount();

    localStorage.setItem('token', 'the-next-token');
    open();
    expect(box()).toHaveValue('Lunch');
  });

  // It was most likely saved: offering it again would enter it twice
  it('does not have it again when the page is loaded again while it is being saved', async () => {
    const view = open();
    await userEvent.type(box(), 'Lunch');
    view.rerender(form({ saving: true }));
    reload(view);

    open();
    expect(box()).toHaveValue('');
  });

  it('does not have it again when leaving the page broke the request off', async () => {
    const view = open();
    await userEvent.type(box(), 'Lunch');
    view.rerender(form({ saving: true }));
    view.rerender(form({ saving: false }));
    reload(view);

    open();
    expect(box()).toHaveValue('');
  });

  it('has it again when saving did not work, and when the session ended while it was saved', async () => {
    const first = open();
    await userEvent.type(box(), 'Lunch');
    first.rerender(form({ saving: true }));
    first.rerender(form({ saving: false }));
    await aMoment();
    reload(first);

    const second = open();
    expect(box()).toHaveValue('Lunch');
    second.rerender(form({ saving: true }));
    localStorage.removeItem('token');
    second.unmount();
    await aMoment();

    localStorage.setItem('token', 'the-next-token');
    open();
    expect(box()).toHaveValue('Lunch');
  });

  it('shows it to nobody else', async () => {
    const view = open();
    await userEvent.type(box(), 'A gift for Lan');
    reload(view);

    keepAnswersOf('user-2');
    const other = open();
    expect(box()).toHaveValue('');
    other.unmount();

    keepAnswersOf('user-1');
    dropDrafts(); // logging out
    open();
    expect(box()).toHaveValue('');
  });
});
