import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import IconPicker from './IconPicker.jsx';
import { ICON_NAMES } from '../../utils/categoryIcons.js';

const icon = (name) => screen.getByTestId(`icon-${name}`);

describe('IconPicker', () => {
  it('shows every icon in named groups, and Auto', () => {
    render(<IconPicker value={null} onChange={vi.fn()} color="#4A9FE3" />);
    expect(screen.getAllByRole('button')).toHaveLength(ICON_NAMES.length + 1);
    expect(screen.getByRole('button', { name: 'Auto' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('group', { name: 'Food & drink' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Income' })).toBeInTheDocument();
  });

  // Nobody translates 45 names of drawings ("utensils", "banknote"): where an icon stands is said in every language
  it('names an icon by its group and its place in it', () => {
    render(<IconPicker value={null} onChange={vi.fn()} color="#4A9FE3" />);
    const [first, second] = within(screen.getByRole('group', { name: 'Food & drink' })).getAllByRole('button');
    expect(first).toHaveAccessibleName('Food & drink, icon 1');
    expect(second).toHaveAccessibleName('Food & drink, icon 2');
    const names = screen.getAllByRole('button').map((button) => button.getAttribute('aria-label') ?? button.textContent);
    expect(new Set(names).size).toBe(names.length);
  });

  it('marks the chosen icon as pressed', () => {
    render(<IconPicker value="coffee" onChange={vi.fn()} color="#4A9FE3" />);
    expect(icon('coffee')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Auto' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('marks the matching icon for an old emoji', () => {
    render(<IconPicker value="🍜" onChange={vi.fn()} color="#4A9FE3" />);
    expect(icon('utensils')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Auto' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('calls onChange with the icon name, and null for Auto', async () => {
    const onChange = vi.fn();
    render(<IconPicker value="coffee" onChange={onChange} color="#4A9FE3" />);
    await userEvent.click(icon('plane'));
    expect(onChange).toHaveBeenCalledWith('plane');
    await userEvent.click(screen.getByRole('button', { name: 'Auto' }));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('cannot be used while disabled', async () => {
    const onChange = vi.fn();
    render(<IconPicker value={null} onChange={onChange} color="#4A9FE3" disabled />);
    await userEvent.click(icon('plane'));
    expect(onChange).not.toHaveBeenCalled();
  });
});
