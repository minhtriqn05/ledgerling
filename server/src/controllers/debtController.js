import * as debtService from "../services/debtService.js";

// The user always comes from the token (req.user.id, set by requireAuth).

export async function list(req, res) {
  const data = await debtService.listDebts(req.user.id, req.listQuery);
  res.status(200).json({ success: true, data });
}

export async function getOne(req, res) {
  const data = await debtService.getDebt(req.user.id, req.params.id);
  res.status(200).json({ success: true, data });
}

export async function create(req, res) {
  const data = await debtService.createDebt(req.user.id, req.body, req.user.language);
  res.status(201).json({ success: true, data });
}

export async function update(req, res) {
  const data = await debtService.updateDebt(req.user.id, req.params.id, req.body);
  res.status(200).json({ success: true, data });
}

export async function remove(req, res) {
  const data = await debtService.deleteDebt(req.user.id, req.params.id);
  res.status(200).json({ success: true, data });
}
