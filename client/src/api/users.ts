import { call } from './call.ts';
import type { Avatar, BodyOf } from './types.ts';

// The signed-in user's own account (docs/api-plan.md, "Users" and "Auth")

export const updateProfile = (name: string) => call('PATCH /users/me', { body: { name } });

// An uploaded photo is a data URL. Which ready-made pictures there are, the server knows best: it checks the name.
export const setAvatar = (avatar: Avatar) => call('PATCH /users/me/avatar', { body: avatar as BodyOf<'PATCH /users/me/avatar'> });

// The app shows the first letter of the name again
export const removeAvatar = () => call('DELETE /users/me/avatar');

// The old token stopped working, so the caller must store the new one
export const changePassword = (currentPassword: string, newPassword: string) =>
  call('PATCH /users/me/password', { body: { currentPassword, newPassword } });

// Every other device is logged out, this one gets a new token
export const logoutAllDevices = () => call('POST /auth/logout-all');

export const updatePreferences = (body: BodyOf<'PATCH /users/me/preferences'>) => call('PATCH /users/me/preferences', { body });

// The code that opens the account when its password is forgotten. The one from before stops working.
export const makeRecoveryCode = (password: string) => call('POST /users/me/recovery-code', { body: { password } });

// Everything the user owns, as one object
export const exportMyData = () => call('GET /users/me/export');

// The same, brought back in. preview: only says what would be added.
export const importMyData = (body: BodyOf<'POST /users/me/import'>) => call('POST /users/me/import', { body });

// Deletes the account and all its data. Throws a 400 (WRONG_PASSWORD) for a wrong password.
export async function deleteAccount(password: string) {
  await call('DELETE /users/me', { body: { password } });
}
