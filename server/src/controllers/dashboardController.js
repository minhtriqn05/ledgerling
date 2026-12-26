import { getDashboard } from "../services/dashboardService.js";
import { getLookups } from "../services/lookupService.js";

// The user always comes from the token (req.user.id, set by requireAuth).

export async function dashboard(req, res) {
  const data = await getDashboard(req.user.id, req.query);
  res.status(200).json({ success: true, data });
}

export async function lookups(req, res) {
  const data = await getLookups(req.user.id, req.lookupNames);
  res.status(200).json({ success: true, data });
}
