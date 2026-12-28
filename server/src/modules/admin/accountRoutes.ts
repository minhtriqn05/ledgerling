import type { Response } from "express";
import { disconnectUser } from "../../core/events/realtime.ts";
import { afterAnswer } from "../../core/http/afterAnswer.ts";
import { patch, post, remove, type Route } from "../../core/http/route.ts";
import { confirmation, deletedAccount } from "../users/userSchema.ts";
import * as accounts from "./accountService.ts";
import { AdminUser, ResetLinkMade, newRole, newStatus, userParams } from "./adminSchema.ts";

// What an admin does with one account. The change belongs to that account, so it waits for a write of its owner and the other way
// round.
const whose = ({ params }: { params: { id: string } }) => params.id;
const GUARDS = ["USER_NOT_FOUND", "CANNOT_CHANGE_SELF", "ADMIN_PROTECTED", "DEMO_READ_ONLY"] as const;
const CONFIRMED = [...GUARDS, "PASSWORD_REQUIRED", "WRONG_PASSWORD"] as const;

// The open tabs of somebody whose tokens have just stopped working
const letGo = (res: Response, id: string) => afterAnswer(res, () => disconnectUser(id));

export const accountRoutes: Route[] = [
  patch(
    "/users/:id/status",
    {
      summary: "Disable or enable an account",
      description:
        'Disabling raises the token version of the user, so every token the user already has stops working (401), and the user cannot log in (403 "Account disabled") until the account is enabled again. Not possible for yourself, for the owner and for the demo account; for another admin only as the owner.',
      params: userParams,
      body: newStatus,
      answer: AdminUser,
      errors: ["STATUS_INVALID", "USER_NOT_FOUND", "CANNOT_DISABLE_SELF", "CANNOT_DISABLE_ADMIN", "DEMO_READ_ONLY"],
      whose,
    },
    async ({ userId, params: { id }, body: { status }, res }) => {
      const user = await accounts.setUserStatus(userId, id, status);
      if (status === "disabled") letGo(res, id);
      return user;
    }
  ),
  post(
    "/users/:id/logout",
    { summary: "Log somebody out of every device", description: "For a phone that is lost.", params: userParams, answer: AdminUser, errors: GUARDS, whose },
    async ({ userId, params: { id }, res }) => {
      const user = await accounts.signOut(userId, id);
      letGo(res, id);
      return user;
    }
  ),
  post(
    "/users/:id/reset-link",
    {
      summary: "Make a link for a new password",
      description:
        "It works once and for 30 minutes; a new one takes the place of the one before. Only its hash is kept. The admin sends it to the owner of the account, who sees a notification after using it. The password of the admin is sent again to confirm.",
      params: userParams,
      body: confirmation,
      answer: ResetLinkMade,
      errors: CONFIRMED,
      isSecret: true,
      whose,
    },
    ({ userId, params: { id }, body: { password } }) => accounts.makeLink(userId, id, password)
  ),
  patch(
    "/users/:id/role",
    {
      summary: "Make somebody an admin, or take the role away",
      description: "Only the owner can do it, with the own password. It applies to the next request of that user.",
      params: userParams,
      body: newRole,
      answer: AdminUser,
      errors: [...CONFIRMED, "OWNER_ONLY"],
      whose,
    },
    ({ userId, params: { id }, body }) => accounts.setUserRole(userId, id, body)
  ),
  remove(
    "/users/:id",
    {
      summary: "Delete an account with everything in it",
      description: "It cannot be undone. The password of the admin is sent again to confirm.",
      params: userParams,
      body: confirmation,
      answer: deletedAccount,
      errors: CONFIRMED,
      whose,
    },
    async ({ userId, params: { id }, body: { password }, res }) => {
      const answer = await accounts.deleteUser(userId, id, password);
      letGo(res, id);
      return answer;
    }
  ),
];
