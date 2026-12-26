import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import FittingNumber from './FittingNumber.jsx';

describe('FittingNumber', () => {
  it('tells the style sheet how long the number is, so that a long one gets smaller', () => {
    render(<FittingNumber value="1.250.000.000đ" data-testid="number" />);

    const number = screen.getByTestId('number');
    expect(number).toHaveTextContent('1.250.000.000đ');
    expect(number.style.getPropertyValue('--length')).toBe('14');
  });

  it('keeps the place of a number that is on its way, and shows no amount', () => {
    render(<FittingNumber value={undefined} data-testid="number" />);

    const number = screen.getByTestId('number');
    expect(number).not.toBeEmptyDOMElement();
    expect(number).not.toHaveTextContent(/\d/);
  });
});
