import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Scene from './Scene.tsx';

const images = (container) => [...container.querySelectorAll('img')];
const shown = (container) => images(container).filter((image) => image.dataset.shown).map((image) => image.getAttribute('src'));

describe('Scene', () => {
  it('keeps the old picture until the new one is there', () => {
    const { container, rerender } = render(<Scene place="fields" light="noon" />);
    expect(shown(container)).toEqual([]);
    fireEvent.load(images(container)[0]);
    const [fields] = shown(container);

    rerender(<Scene place="valley" light="noon" />);
    expect(shown(container)).toEqual([fields]);
    fireEvent.load(images(container)[1]);
    expect(shown(container)).toHaveLength(1);
    expect(shown(container)).not.toEqual([fields]);
  });

  // The browser says once that a picture has loaded: the way back once left a black page
  it('shows the picture of the page before at once on the way back', () => {
    const { container, rerender } = render(<Scene place="fields" light="noon" />);
    fireEvent.load(images(container)[0]);
    const before = shown(container);
    rerender(<Scene place="valley" light="noon" />);
    fireEvent.load(images(container)[1]);

    rerender(<Scene place="fields" light="noon" />);
    expect(shown(container)).toEqual(before);
  });
});
