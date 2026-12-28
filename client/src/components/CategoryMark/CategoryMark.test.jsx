import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import CategoryMark from './CategoryMark.tsx';

describe('CategoryMark', () => {
  it.each([
    ['an icon name', { name: 'Zzz', icon: 'utensils' }, 'utensils'],
    ['no icon: guessed from the name', { name: 'Food', icon: null }, 'utensils'],
    ['no icon and no hint: the picture for everything else', { name: 'Zzz' }, 'shapes'],
    ['an emoji of the old picker: its picture', { name: 'Zzz', icon: '🍜' }, 'utensils'],
  ])('draws a picture and no text for %s', (_, category, picture) => {
    render(<CategoryMark category={category} />);
    const mark = screen.getByTestId('category-mark');
    expect(mark).toHaveAttribute('data-picture', picture);
    expect(mark.getAttribute('src')).toMatch(/\.webp/);
    expect(mark).toHaveTextContent('');
  });

  it('keeps an emoji that has no picture', () => {
    render(<CategoryMark category={{ name: 'Fun', icon: '🦄' }} />);
    expect(screen.getByTestId('category-mark')).toHaveTextContent('🦄');
  });

  it('keeps its place while the picture loads, and is hidden from screen readers', () => {
    render(<CategoryMark category={{ name: 'Food' }} size={26} />);
    const mark = screen.getByTestId('category-mark');
    expect(mark).toHaveAttribute('width', '26');
    expect(mark).toHaveAttribute('height', '26');
    expect(mark).toHaveAttribute('aria-hidden', 'true');
  });
});
