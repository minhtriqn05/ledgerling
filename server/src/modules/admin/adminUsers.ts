import { isDemoEmail } from "../demo/demoAccount.ts";

// A user as an admin sees it. Only these fields are ever read from the database (never passwordHash), and the answer is built
// field by field.
export const USER_FIELDS = "name email avatar role adminBy status seenOn createdAt";

export interface Shown {
  _id: unknown;
  name: string;
  email: string;
  avatar?: { type: string; value: string } | null;
  role?: string;
  adminBy?: unknown;
  status?: string;
  seenOn?: string;
  createdAt: Date;
}

// Nobody can take anything away from an owner: scripts/make-admin.ts made this account an admin, and not another admin
export const isOwner = ({ role, adminBy }: Pick<Shown, "role" | "adminBy">) => role === "admin" && !adminBy;

export const toAdminUser = (user: Shown, transactionCount: number) => {
  const { _id, name, email, avatar, role = "user", status = "active", seenOn, createdAt } = user;
  return { _id, name, email, ...(avatar && { avatar }), role, isOwner: isOwner(user), isDemo: isDemoEmail(email), status, ...(seenOn && { seenOn }), createdAt, transactionCount };
};
