import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import Avatar from './Avatar.tsx';
import { presetAvatarUrl } from '../../utils/avatarAssets.ts';

// A 1x1 WebP is enough: the Avatar only checks that the text looks like a data URL of a photo
const PHOTO = 'data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==';

describe('Avatar', () => {
  it('shows the first letter of the name, hidden from screen readers', () => {
    const { container } = render(<Avatar name="minh tri" />);
    const avatar = container.firstChild;

    expect(avatar).toHaveTextContent('M');
    expect(avatar).toHaveAttribute('aria-hidden', 'true');
    expect(avatar).toHaveAttribute('data-avatar', 'initial');
  });

  it('takes its color from the name', () => {
    const { container, rerender } = render(<Avatar name="Anna" />);
    const color = () => container.firstChild.firstChild.style.getPropertyValue('--tone');
    const first = color();
    expect(first).toMatch(/^var\(--letter-[1-8]\)$/);

    rerender(<Avatar name="Anna" />);
    expect(color()).toBe(first);
  });

  it('puts the letter on the color that was picked', () => {
    const { container } = render(<Avatar name="Tri" avatar={{ type: 'preset', value: 'letter-3' }} />);

    expect(container.firstChild).toHaveAttribute('data-avatar', 'preset');
    expect(container.firstChild).toHaveTextContent('T');
    expect(container.firstChild.firstChild.style.getPropertyValue('--tone')).toBe('var(--letter-3)');
  });

  it.each(['beach', 'coin', 'coffee', 'wallet'])('has a picture for %s', (id) => {
    const { container } = render(<Avatar name="Tri" avatar={{ type: 'preset', value: id }} />);
    expect(container.querySelector('img')).toHaveAttribute('src', presetAvatarUrl(id));
    expect(presetAvatarUrl(id)).toContain(id);
  });

  it('draws a ready-made avatar instead of the letter', () => {
    const { container } = render(<Avatar name="Tri" avatar={{ type: 'preset', value: 'panda' }} />);

    expect(container.firstChild).toHaveAttribute('data-avatar', 'preset');
    // Vite may turn a small drawing into a data URL, so the address is compared with the one the app itself gives
    expect(container.querySelector('img')).toHaveAttribute('src', presetAvatarUrl('panda'));
    expect(presetAvatarUrl('panda')).not.toBe(presetAvatarUrl('cat'));
    expect(container.firstChild).not.toHaveTextContent('T');
  });

  it('draws an uploaded photo', () => {
    const { container } = render(<Avatar name="Tri" avatar={{ type: 'upload', value: PHOTO }} />);

    expect(container.firstChild).toHaveAttribute('data-avatar', 'upload');
    expect(container.querySelector('img')).toHaveAttribute('src', PHOTO);
  });

  it('falls back to the letter for an unknown id or a value that is not a photo', () => {
    for (const avatar of [
      { type: 'preset', value: 'not-an-avatar' },
      { type: 'upload', value: 'https://example.com/x.png' },
      { type: 'upload', value: 'data:image/svg+xml;base64,PHN2Zy8+' },
      { type: 'other', value: 'cat' },
      null,
    ]) {
      const { container, unmount } = render(<Avatar name="Tri" avatar={avatar} />);
      expect(container.querySelector('img')).toBeNull();
      expect(container.firstChild).toHaveTextContent('T');
      unmount();
    }
  });
});
