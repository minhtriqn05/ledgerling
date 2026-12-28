import { findPage, type Paging } from "../../core/db/paging.ts";
import User from "../users/User.ts";
import AdminLog, { type AdminAction } from "./AdminLog.ts";

// person: the name of the account it was done to
export async function writeDown(adminId: string, action: AdminAction, person?: string) {
  const admin = await User.findById(adminId).select("name").lean();
  await AdminLog.create({ adminId, action, admin: admin!.name, ...(person && { person }) });
}

// An id starts with the moment it was made, so this is the newest first
export const readLog = (paging: Paging) => findPage(AdminLog.find().sort({ _id: -1 }), paging);
