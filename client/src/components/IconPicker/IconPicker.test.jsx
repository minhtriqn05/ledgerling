import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import IconPicker from './IconPicker.tsx';
import { ICON_NAMES } from '../../utils/categoryIcons.ts';

const pressed = () => screen.getAllByRole('button', { pressed: true });
const icon = (name) => screen.getByTestId(`icon-${name}`);

describe('IconPicker', () => {
  it('shows every picture once', () => {
    render(<IconPicker value={null} onChange={vi.fn()} name="" />);
    expect(screen.getAllByRole('button')).toHaveLength(ICON_NAMES.length);
  });

  it('marks the picture that the app takes from the name until one is chosen', () => {
    const { rerender } = render(<IconPicker value={null} onChange={vi.fn()} name="Coffee" />);
    expect(pressed()).toEqual([icon('coffee')]);
    rerender(<IconPicker value={null} onChange={vi.fn()} name="Salary" />);
    expect(pressed()).toHaveLength(1);
    expect(icon('coffee')).toHaveAttribute('aria-pressed', 'false');
  });

  // Nobody translates 45 names of drawings ("utensils", "banknote"): where an icon stands is said in every language
  it('names an icon by its group and its place in it', () => {
    render(<IconPicker value={null} onChange={vi.fn()} name="" />);
    const [first, second] = screen.getAllByRole('button', { name: /^Food & drink/ });
    expect(first).toHaveAccessibleName('Food & drink, icon 1');
    expect(second).toHaveAccessibleName('Food & drink, icon 2');
    const names = screen.getAllByRole('button').map((button) => button.getAttribute('aria-label') ?? button.textContent);
    expect(new Set(names).size).toBe(names.length);
  });

  it('marks the chosen icon as pressed', () => {
    render(<IconPicker value="coffee" onChange={vi.fn()} name="" />);
    expect(pressed()).toEqual([icon('coffee')]);
  });

  it('marks the matching icon for an old emoji', () => {
    render(<IconPicker value="🍜" onChange={vi.fn()} name="" />);
    expect(pressed()).toEqual([icon('utensils')]);
  });

  it('calls onChange with the icon name, and null for the one that was chosen: the name decides again', async () => {
    const onChange = vi.fn();
    render(<IconPicker value="coffee" onChange={onChange} name="" />);
    await userEvent.click(icon('plane'));
    expect(onChange).toHaveBeenCalledWith('plane');
    await userEvent.click(icon('coffee'));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('cannot be used while disabled', async () => {
    const onChange = vi.fn();
    render(<IconPicker value={null} onChange={onChange} name="" disabled />);
    await userEvent.click(icon('plane'));
    expect(onChange).not.toHaveBeenCalled();
  });
});
