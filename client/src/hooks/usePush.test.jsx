import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { testPushDevice } from '../api/push.ts';
import { turnOnPush } from '../utils/pushDevice.ts';
import { usePush } from './usePush.ts';

vi.mock('../api/push.ts', () => ({ testPushDevice: vi.fn() }));
vi.mock('../utils/pushDevice.ts', () => ({ turnOnPush: vi.fn(), turnOffPush: vi.fn() }));
const now = vi.hoisted(() => ({ state: 'off', user: { _id: 'a' } }));
vi.mock('../utils/pushState.ts', () => ({ usePushState: () => now.state, pushDevice: () => 'device-1' }));
vi.mock('../context/AuthContext.tsx', () => ({ useAuth: () => ({ user: now.user }) }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }));
vi.mock('../context/ToastContext.tsx', () => ({ useToast: () => toast }));

const start = (state, user = { _id: 'a' }) => {
  Object.assign(now, { state, user });
  return renderHook(() => usePush()).result;
};
const press = (task) => act(async () => void (await task()));

beforeEach(() => {
  vi.resetAllMocks();
  turnOnPush.mockResolvedValue(true);
  testPushDevice.mockResolvedValue({ sent: true });
});

describe('usePush', () => {
  it('signs the device up before the first message is tried', async () => {
    await press(start('off').current.test);
    expect(turnOnPush).toHaveBeenCalledWith('a', 'en');
    expect(testPushDevice).toHaveBeenCalledWith('device-1');
    expect(toast.success).toHaveBeenCalledOnce();
  });

  it('sends nothing after a no, and says so', async () => {
    turnOnPush.mockResolvedValue(false);
    await press(start('off').current.test);
    expect(testPushDevice).not.toHaveBeenCalled();
    expect(toast.warning).toHaveBeenCalledWith('The browser has not allowed notifications');
  });

  it('signs up again when the server has forgotten the device', async () => {
    testPushDevice.mockRejectedValueOnce({ response: { status: 404, data: { code: 'DEVICE_NOT_FOUND' } } });
    await press(start('on').current.test);
    expect(turnOnPush).toHaveBeenCalledOnce();
    expect(testPushDevice).toHaveBeenCalledTimes(2);
  });

  it('only draws one in the demo and in a browser that has none: each press the next example', async () => {
    for (const push of [start('off', { _id: 'demo', isDemo: true }), start('unsupported')]) {
      await press(push.current.turnOn);
      expect(push.current.example).toBe(1);
      act(() => push.current.closeExample());
      expect(push.current.example).toBe(0);
      await press(push.current.test);
      await waitFor(() => expect(push.current.example).toBe(2));
    }
    expect(turnOnPush).not.toHaveBeenCalled();
    expect(testPushDevice).not.toHaveBeenCalled();
  });
});
