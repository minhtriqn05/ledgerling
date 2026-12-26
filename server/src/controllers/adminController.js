import * as adminService from "../services/adminService.js";
import { disconnectUser } from "../services/realtimeService.js";

export async function stats(req, res) {
  const data = await adminService.getStats();
  res.status(200).json({ success: true, data });
}

export async function users(req, res) {
  const { items, meta } = await adminService.listUsers(req.listQuery);
  res.status(200).json({ success: true, data: items, meta });
}

export async function setStatus(req, res) {
  const data = await adminService.setUserStatus(req.user.id, req.params.id, req.body.status);
  res.status(200).json({ success: true, data });
  if (req.body.status === "disabled") disconnectUser(req.params.id);
}
