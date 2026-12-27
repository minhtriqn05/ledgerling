import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ignoreStrayClicks, noteFocusReturn } from './strayClicks.ts';

let stopListening;
let pressed;

beforeEach(() => {
  pressed = vi.fn();
  document.body.innerHTML = `
    <ul>
      <li><button id="first"><svg></svg></button></li>
      <li><button id="second"><svg></svg></button></li>
    </ul>
    <label for="box" id="label">Repeat</label><input id="box" type="checkbox">
    <p id="text">Text</p>`;
  document.querySelectorAll('button, input').forEach((element) => element.addEventListener('click', () => pressed(element.id)));
  stopListening = ignoreStrayClicks();
});

afterEach(() => {
  stopListening();
  document.body.innerHTML = '';
});

const find = (id) => document.getElementById(id);

// One event with the time and the place the browser would give it
function send(type, target, { at, x = 100, y = 100, ...rest } = {}) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, ...rest });
  if (at !== undefined) Object.defineProperty(event, 'timeStamp', { value: at });
  target.dispatchEvent(event);
  return event;
}

const click = (id, detail, more) => send('click', find(id), { detail, ...more });

function tap(id, more) {
  const down = new Event('pointerdown', { bubbles: true });
  down.pointerType = 'touch';
  find(id).dispatchEvent(down);
  return send('click', find(id), { detail: 1, ...more });
}

describe('ignoreStrayClicks', () => {
  it('lets a double click on one button press it twice, also when its icon was drawn again in between', () => {
    send('click', find('first').querySelector('svg'), { detail: 1 });
    find('first').innerHTML = '<svg></svg>';
    send('click', find('first').querySelector('svg'), { detail: 2 });
    expect(pressed.mock.calls).toEqual([['first'], ['first']]);
  });

  it('stops the second click on what took the place of the first button, and those that follow without a pause', () => {
    click('first', 1);
    expect(click('second', 2).defaultPrevented).toBe(true);
    click('second', 3);
    expect(pressed.mock.calls).toEqual([['first']]);

    // A click of its own, after a pause
    click('second', 1);
    expect(pressed.mock.calls).toEqual([['first'], ['second']]);
  });

  it('stops the second click that falls from a button on something else', () => {
    click('first', 1);
    const heard = vi.fn();
    find('text').addEventListener('click', heard);
    click('text', 2);
    expect(heard).not.toHaveBeenCalled();
  });

  it('keeps the focus where the first click has put it', () => {
    click('first', 1);
    expect(send('mousedown', find('text'), { detail: 2 }).defaultPrevented).toBe(true);
    expect(send('mousedown', find('first'), { detail: 2 }).defaultPrevented).toBe(false);
  });

  it('takes a label and its field for one control', () => {
    // The browser sends the click on the field itself, after each click on the label
    click('label', 1);
    click('box', 1);
    expect(click('label', 2).defaultPrevented).toBe(false);
  });

  it('knows two quick taps of a finger by their time and place', () => {
    tap('first', { at: 1000 });
    tap('second', { at: 1200, x: 108 });
    expect(pressed.mock.calls).toEqual([['first']]);

    tap('second', { at: 1900 });
    tap('first', { at: 2000, y: 160 });
    expect(pressed.mock.calls).toEqual([['first'], ['second'], ['first']]);
  });

  it('two quick clicks of a mouse that the browser does not count as one are two', () => {
    click('first', 1, { at: 1000 });
    click('second', 1, { at: 1100 });
    expect(pressed.mock.calls).toEqual([['first'], ['second']]);
  });

  it('stops a second Enter on the button that has just got the focus back from a dialog', () => {
    find('first').focus();
    noteFocusReturn();
    const closed = performance.now();
    click('first', 0, { at: closed + 150 });
    expect(pressed).not.toHaveBeenCalled();

    click('second', 0, { at: closed + 150 });
    click('first', 0, { at: closed + 900 });
    expect(pressed.mock.calls).toEqual([['second'], ['first']]);
  });

  it('a held Enter presses a button once, and can still be typed in a field', () => {
    const held = (id) => {
      const event = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true });
      find(id).dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(held('first')).toBe(true);
    expect(held('box')).toBe(false);
  });

  it('stops nothing any more once it no longer listens', () => {
    stopListening();
    click('first', 1);
    click('second', 2);
    expect(pressed.mock.calls).toEqual([['first'], ['second']]);
  });
});
