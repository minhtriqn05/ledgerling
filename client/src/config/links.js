// The addresses of Ledgerling itself. server/src/config/links.js holds the same ones: Vercel and Render only get their
// own folder of the repository, so neither side can import the other's. npm run docs:check compares the two, and every
// address in the documents, with this file.
export const APP_URL = 'https://ledgerling-ten.vercel.app';
export const API_ORIGIN = 'https://ledgerling-api.onrender.com';
export const API_URL = `${API_ORIGIN}/api`;
export const API_DOCS_URL = `${API_ORIGIN}/api-docs`;
export const REPO_URL = 'https://github.com/minhtriqn05/ledgerling';
