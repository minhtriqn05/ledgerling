import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import LargeAmount from './LargeAmount.jsx';

const markup = (value) => render(<strong><LargeAmount value={value} /></strong>).container.firstChild.innerHTML;

describe('LargeAmount', () => {
  it('may break after a group separator only, so a very large amount never leaves its card', () => {
    expect(markup(999999999999)).toBe('999,<wbr>999,<wbr>999,<wbr>999<small>&nbsp;₫</small>');
  });

  it('keeps the minus sign with its number', () => {
    expect(markup(-1500000)).toBe('−1,<wbr>500,<wbr>000<small>&nbsp;₫</small>');
  });

  it('has nowhere to break in a small amount', () => {
    expect(markup(0)).toBe('0<small>&nbsp;₫</small>');
  });
});
