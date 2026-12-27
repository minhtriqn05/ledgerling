import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ME } from '../../data/me.ts';
import { queryClient } from '../../data/queryClient.ts';
import DemoHint from './DemoHint.tsx';

it('says in the demo that everybody sees what is entered, and nothing in an own account', () => {
  queryClient.setQueryData(ME, { _id: 'u1', isDemo: false });
  const { container, unmount } = render(<DemoHint />);
  expect(container).toBeEmptyDOMElement();
  unmount();

  queryClient.setQueryData(ME, { _id: 'demo', isDemo: true });
  render(<DemoHint />);
  expect(screen.getByText(/everybody can see and change what is entered here/)).toBeInTheDocument();
});
