import { call } from './call.ts';
import type { BodyOf } from './types.ts';

// The devices that show the notifications while the app is closed (docs/api-plan.md, "Push messages")

export const getPushKey = async () => (await call('GET /push/key')).publicKey;
export const savePushDevice = (device: BodyOf<'PUT /push/devices'>) => call('PUT /push/devices', { body: device });
export const removePushDevice = (id: string) => call('DELETE /push/devices/{id}', { path: { id } });
export const testPushDevice = (id: string) => call('POST /push/devices/{id}/test', { path: { id } });
