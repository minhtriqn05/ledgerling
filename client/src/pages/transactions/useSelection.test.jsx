import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSelection } from './useSelection.ts';

const row = (id, more) => ({ _id: id, ...more });
const start = (rows) => renderHook(({ rows: shown, view }) => useSelection(shown, view), { initialProps: { rows, view: 'page 1' } });
const ticked = ({ current }) => [...current.ids];

describe('useSelection', () => {
  it('ticks and unticks one row', () => {
    const { result } = start([row('a'), row('b')]);
    act(() => result.current.toggle('a'));
    act(() => result.current.toggle('b'));
    act(() => result.current.toggle('a'));
    expect(ticked(result)).toEqual(['b']);
    act(() => result.current.clear());
    expect(ticked(result)).toEqual([]);
  });

  it('unticks a row that is no longer on the page', () => {
    const { result, rerender } = start([row('a'), row('b')]);
    act(() => result.current.toggleAll(true));
    rerender({ rows: [row('b'), row('c')], view: 'page 2' });
    expect(ticked(result)).toEqual(['b']);
    rerender({ rows: [row('a'), row('b')], view: 'page 1' });
    expect(ticked(result)).toEqual(['b']);
  });

  it('gives the tick back to a row that could not be deleted', () => {
    const { result, rerender } = start([row('a'), row('b')]);
    act(() => result.current.toggle('a'));
    rerender({ rows: [row('b')], view: 'page 1' });
    expect(ticked(result)).toEqual([]);
    rerender({ rows: [row('a'), row('b')], view: 'page 1' });
    expect(ticked(result)).toEqual(['a']);
  });

  it('"select all" leaves out what is still being saved', () => {
    const { result } = start([row('new-1', { saving: true }), row('a'), row('b')]);
    act(() => result.current.toggleAll(true));
    expect(ticked(result)).toEqual(['a', 'b']);
    act(() => result.current.toggleAll(false));
    expect(ticked(result)).toEqual([]);
  });

  it('a range gives every row from the last one to this one what this one gets', () => {
    const { result } = start([row('a'), row('b'), row('new-1', { saving: true }), row('c'), row('d')]);
    act(() => result.current.toggle('a'));
    act(() => result.current.toggle('c', true));
    expect(ticked(result)).toEqual(['a', 'b', 'c']);
    act(() => result.current.toggle('b', true));
    expect(ticked(result)).toEqual(['a']);
  });

  it('a range without a row before it is only that row', () => {
    const { result } = start([row('a'), row('b')]);
    act(() => result.current.toggle('b', true));
    expect(ticked(result)).toEqual(['b']);
  });

  it('is active before the first row is ticked, until it is cleared', () => {
    const { result } = start([row('a')]);
    expect(result.current.active).toBe(false);
    act(() => result.current.start());
    expect(result.current.active).toBe(true);
    act(() => result.current.clear());
    expect(result.current.active).toBe(false);
  });
});
