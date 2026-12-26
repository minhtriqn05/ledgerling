import * as authService from "../services/authService.js";
import { countUnread } from "../services/notificationService.js";
import { disconnectUser } from "../services/realtimeService.js";
import { processDueRules } from "../services/recurringService.js";
import { hasTransactions } from "../services/statsService.js";

// Controllers only translate between HTTP and the service. Express 5 forwards
// errors thrown in async handlers to errorHandler, so no try/catch is needed.

// The number on the bell. It comes with the answers that say who is signed in, because the app shows both at once. The
// recurring transactions that are due make a notification, so they come first.
async function sessionMeta(userId) {
  await processDueRules(userId);
  const { count } = await countUnread(userId);
  return { unreadNotifications: count };
}

// Right after signing in the app has nothing else yet. The Dashboard of an account without transactions looks different, so
// it has to know that before its numbers are there.
async function signInMeta(userId) {
  const meta = await sessionMeta(userId);
  return { ...meta, hasTransactions: await hasTransactions(userId) };
}

export async function register(req, res) {
  const data = await authService.register(req.body);
  res.status(201).json({ success: true, data, meta: { unreadNotifications: 0, hasTransactions: false } });
}

export async function me(req, res) {
  const [data, meta] = await Promise.all([authService.getCurrentUser(req.user.id), sessionMeta(req.user.id)]);
  res.status(200).json({ success: true, data, meta });
}

export async function login(req, res) {
  const data = await authService.login(req.body);
  res.status(200).json({ success: true, data, meta: await signInMeta(data.user._id) });
}

export async function logoutAll(req, res) {
  const data = await authService.logoutAll(req.user.id);
  res.status(200).json({ success: true, data });
  // After the answer, so this device has its new token by the time its old socket closes
  disconnectUser(req.user.id);
}

export async function demo(req, res) {
  const data = await authService.loginDemo();
  res.status(200).json({ success: true, data, meta: await signInMeta(data.user._id) });
}
