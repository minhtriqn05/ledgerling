import { askTogether } from './together.js';

// GET /tags (docs/api-plan.md, endpoint 23).
// Returns the tags the user has used, most used first: [{ tag: 'work', count: 12 }, ...]
export const getTags = () => askTogether('tags', '/tags');
