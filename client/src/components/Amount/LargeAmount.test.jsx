import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import LargeAmount from './LargeAmount.tsx';

const amount = (value) => render(<LargeAmount value={value} />).container.firstChild;

describe('LargeAmount', () => {
  it('is one piece without a place to break, and tells the style sheet how long it is, so a large one gets smaller', () => {
    const large = amount(999999999999);
    expect(large.innerHTML).toBe('999,999,999,999<small>&nbsp;₫</small>');
    expect(large.style.getPropertyValue('--length')).toBe('16');
  });

  it('keeps the minus sign with its number', () => {
    expect(amount(-1500000).innerHTML).toBe('−1,500,000<small>&nbsp;₫</small>');
  });

  it('writes a small amount the same way', () => {
    const none = amount(0);
    expect(none.innerHTML).toBe('0<small>&nbsp;₫</small>');
    expect(none.style.getPropertyValue('--length')).toBe('2');
  });
});
