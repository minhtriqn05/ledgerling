import type { Response } from "express";
import { disconnectUser } from "../../core/events/realtime.ts";
import { afterAnswer } from "../../core/http/afterAnswer.ts";
import { get, post, reply, type RouteGroup } from "../../core/http/route.ts";
import { headerLanguage } from "../../core/languages.ts";
import { User } from "../users/userSchema.ts";
import { getCurrentUser } from "../users/userService.ts";
import { FirstSession, Session, codeAndPassword, credentials, linkAndPassword, newAccount, sessionMeta, signInMeta } from "./authSchema.ts";
import * as auth from "./authService.ts";
import { resetWithCode, resetWithLink } from "./recoveryService.ts";

// Somebody is back with a new password: every other device goes, and the app learns what it learns after a login
async function backIn(session: Awaited<ReturnType<typeof resetWithCode>>, res: Response) {
  const { id } = session.user;
  afterAnswer(res, () => disconnectUser(id));
  return reply(session, await auth.signInNews(id));
}

export const authRoutes: RouteGroup = {
  path: "/auth",
  tag: "Auth",
  description: "Accounts and tokens. Every other route wants the token of one of these answers: `Authorization: Bearer <token>`.",
  access: "public",
  routes: [
    post(
      "/register",
      {
        summary: "Create an account and get a token",
        description:
          "The account starts with its default income, expense and debt categories and a cash wallet. The answer holds the recovery code of the account, once. An admin can close the site for new accounts, and it closes by itself when the database is nearly full.",
        body: newAccount,
        status: 201,
        answer: FirstSession,
        meta: signInMeta,
        errors: ["NAME_REQUIRED", "NAME_TOO_LONG", "EMAIL_INVALID", "PASSWORD_TOO_SHORT", "PASSWORD_TOO_LONG", "EMAIL_TAKEN", "REGISTRATION_CLOSED", "STORAGE_FULL"],
      },
      async ({ body, req }) => {
        const session = await auth.register({ ...body, language: body.language ?? headerLanguage(req) ?? undefined });
        return reply(session, { unreadNotifications: 0, hasTransactions: false });
      }
    ),
    post(
      "/login",
      {
        summary: "Log in and get a token",
        description: "An unknown email and a wrong password get the same answer, so nobody can find out which addresses have an account.",
        body: credentials,
        answer: Session,
        meta: signInMeta,
        errors: ["EMAIL_INVALID", "PASSWORD_REQUIRED", "INVALID_CREDENTIALS", "ACCOUNT_DISABLED"],
      },
      async ({ body }) => {
        const session = await auth.login(body);
        return reply(session, await auth.signInNews(session.user.id));
      }
    ),
    post(
      "/demo",
      {
        summary: "Sign in to the demo account",
        description:
          'One click for the "Try the demo" button. Returns a token for the shared demo account (demo@example.com, full of sample data made by `npm run seed`). No body is needed. The demo account cannot change its password, log out of all devices or be deleted (403 DEMO_READ_ONLY). Each visitor keeps the theme, the light and the language of their own device.',
        answer: Session,
        meta: signInMeta,
        errors: ["DEMO_UNAVAILABLE"],
      },
      async () => {
        const session = await auth.loginDemo();
        return reply(session, await auth.signInNews(session.user.id));
      }
    ),
    post(
      "/reset-password",
      {
        summary: "Choose a new password with the recovery code",
        description:
          "Every device is logged out, the code is used up, and the answer holds a new one with the token of this device. An unknown email, an account without a code and a wrong code get the same answer after the same time. At most 5 wrong tries in 15 minutes, for one email and from one address.",
        body: codeAndPassword,
        answer: FirstSession,
        meta: signInMeta,
        errors: ["EMAIL_INVALID", "PASSWORD_TOO_SHORT", "PASSWORD_TOO_LONG", "RECOVERY_FAILED", "ACCOUNT_DISABLED"],
      },
      async ({ body, res }) => backIn(await resetWithCode(body), res)
    ),
    post(
      "/reset-with-link",
      {
        summary: "Choose a new password with a link from an admin",
        description: "The link works once and for 30 minutes (POST /admin/users/{id}/reset-link). A notification tells the owner of the account that it was used.",
        body: linkAndPassword,
        answer: FirstSession,
        meta: signInMeta,
        errors: ["PASSWORD_TOO_SHORT", "PASSWORD_TOO_LONG", "RESET_LINK_INVALID", "ACCOUNT_DISABLED"],
      },
      async ({ body, res }) => backIn(await resetWithLink(body), res)
    ),
    get("/me", { summary: "Get the current user", access: "user", answer: User, meta: sessionMeta }, async ({ userId }) => {
      const news = await auth.sessionNews(userId);
      return reply(await getCurrentUser(userId), news);
    }),
    post(
      "/logout-all",
      {
        summary: "Log out of all devices",
        description:
          'Raises the token version, so every token made before (on every device, this one included) stops working. The answer holds a new token for the device that asked, which stays signed in. The app uses it for "Log out of all other devices".',
        access: "user",
        answer: Session,
        isSecret: true,
        notForDemo: true,
      },
      async ({ userId, res }) => {
        const session = await auth.logoutAll(userId);
        afterAnswer(res, () => disconnectUser(userId));
        return session;
      }
    ),
  ],
};
