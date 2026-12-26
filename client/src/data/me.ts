import type { User } from '../api/types.ts';
import { queryClient } from './queryClient.ts';

// The signed-in user is one of the kept answers (data/storage.ts), so the next visit opens the app before the API has answered
export const ME = ['me'];
export const keptMe = () => queryClient.getQueryData<User>(ME) ?? null;
