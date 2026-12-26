// Where the end-to-end tests find the API and the app. Another pair of ports lets two runs work side by side:
// E2E_API_PORT=4200 E2E_APP_PORT=5274 npm run test:e2e
export const API_PORT = process.env.E2E_API_PORT || '4100';
export const APP_PORT = process.env.E2E_APP_PORT || '5174';
export const API_URL = `http://localhost:${API_PORT}/api`;
export const APP_URL = `http://localhost:${APP_PORT}`;
