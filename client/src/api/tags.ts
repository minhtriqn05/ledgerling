import { askTogether } from './together.ts';

// The tags the user has used, most used first
export const getTags = () => askTogether('tags', '/tags');
