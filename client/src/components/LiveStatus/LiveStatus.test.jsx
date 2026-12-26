import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import LiveStatus from './LiveStatus.jsx';
import { useLiveStatus } from '../../context/SocketContext.jsx';
import { useOnline } from '../../hooks/useOnline.js';

vi.mock('../../context/SocketContext.jsx', () => ({ useLiveStatus: vi.fn() }));
vi.mock('../../hooks/useOnline.js', () => ({ useOnline: vi.fn() }));

beforeEach(() => {
  useOnline.mockReturnValue(true);
});

describe('LiveStatus', () => {
  it('says nothing while the app connects for the first time', () => {
    useLiveStatus.mockReturnValue('connecting');
    render(<LiveStatus />);
    expect(screen.getByRole('status')).toHaveTextContent(/^$/);
    expect(screen.getByRole('status')).not.toHaveAttribute('title');
  });

  it.each([
    ['live', 'Live'],
    ['reconnecting', 'Reconnecting…'],
  ])('%s: says "%s"', (status, words) => {
    useLiveStatus.mockReturnValue(status);
    render(<LiveStatus />);
    expect(screen.getByRole('status')).toHaveTextContent(words);
  });

  it('says that it is trying again as soon as the network is gone, whatever the socket still believes', () => {
    useLiveStatus.mockReturnValue('live');
    useOnline.mockReturnValue(false);
    render(<LiveStatus />);
    expect(screen.getByRole('status')).toHaveTextContent('Reconnecting…');
  });
});
