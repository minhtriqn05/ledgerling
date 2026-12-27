import { disconnectUser } from "../../core/events/realtime.ts";
import { afterAnswer } from "../../core/http/afterAnswer.ts";
import { get, post, reply, type RouteGroup } from "../../core/http/route.ts";
import { headerLanguage } from "../../core/languages.ts";
import { User } from "../users/userSchema.ts";
import { getCurrentUser } from "../users/userService.ts";
import { Session, credentials, newAccount, sessionMeta, signInMeta } from "./authSchema.ts";
import * as auth from "./authService.ts";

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
        description: "The account starts with its default income, expense and debt categories and a cash wallet.",
        body: newAccount,
        status: 201,
        answer: Session,
        meta: signInMeta,
        errors: ["NAME_REQUIRED", "NAME_TOO_LONG", "EMAIL_INVALID", "PASSWORD_TOO_SHORT", "PASSWORD_TOO_LONG", "EMAIL_TAKEN"],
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
          'One click for the "Try the demo" button. Returns a token for the shared demo account (demo@example.com, full of sample data made by `npm run seed`). No body is needed. The demo account cannot change its password, log out of all devices or be deleted (403 DEMO_READ_ONLY). Each visitor keeps the theme and the language of their own device.',
        answer: Session,
        meta: signInMeta,
        errors: ["DEMO_UNAVAILABLE"],
      },
      async () => {
        const session = await auth.loginDemo();
        return reply(session, await auth.signInNews(session.user.id));
      }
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
