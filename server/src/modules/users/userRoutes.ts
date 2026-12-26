import { disconnectUser } from "../../core/events/realtime.ts";
import { afterAnswer } from "../../core/http/afterAnswer.ts";
import { get, patch, remove, type RouteGroup } from "../../core/http/route.ts";
import { Session } from "../auth/authSchema.ts";
import { Export, User, confirmation, deletedAccount, newAvatar, newName, newPassword, newPreferences } from "./userSchema.ts";
import * as users from "./userService.ts";

export const userRoutes: RouteGroup = {
  path: "/users",
  tag: "Users",
  description: "The account of the signed-in user: name, avatar, password, preferences, a copy of all data, and deleting it.",
  access: "user",
  routes: [
    patch("/me", { summary: "Change my name", body: newName, answer: User, errors: ["NAME_REQUIRED", "NAME_TOO_LONG"] }, ({ userId, body }) =>
      users.updateProfile(userId, body)
    ),
    remove(
      "/me",
      {
        summary: "Delete my account and everything in it",
        description:
          "Deletes the user and every category, transaction, budget, recurring rule, goal, template and notification that belongs to the user. It cannot be undone. The password is sent again to confirm; a wrong password is a 400 (not a 401, because the client logs out on every 401).",
        body: confirmation,
        answer: deletedAccount,
        errors: ["PASSWORD_REQUIRED", "WRONG_PASSWORD"],
        notForDemo: true,
      },
      async ({ userId, body, res }) => {
        const answer = await users.deleteAccount(userId, body);
        afterAnswer(res, () => disconnectUser(userId));
        return answer;
      }
    ),
    patch(
      "/me/password",
      {
        summary: "Change my password",
        description:
          "Every other device is logged out (the token version goes up) and this device gets a new token in the answer, so it stays signed in. A wrong current password is a 400 (not a 401, because the client logs out on every 401).",
        body: newPassword,
        answer: Session,
        errors: ["CURRENT_PASSWORD_REQUIRED", "NEW_PASSWORD_TOO_SHORT", "PASSWORD_TOO_LONG", "PASSWORD_UNCHANGED", "WRONG_PASSWORD"],
        notForDemo: true,
      },
      async ({ userId, body, res }) => {
        const session = await users.changePassword(userId, body);
        afterAnswer(res, () => disconnectUser(userId));
        return session;
      }
    ),
    patch(
      "/me/avatar",
      {
        summary: "Choose my avatar (a ready-made one or my own photo)",
        description:
          'Either { type: "preset", value: "<id>" } with one of the 32 ready-made avatar ids, or { type: "upload", value: "<data URL>" } with a JPEG, PNG or WebP photo (the app sends a 256x256 WebP of about 100 kB). The photo is checked by its first bytes, not only by its data URL, and may be at most 120 kB. This route accepts a JSON body of up to 200 kB (every other route 100 kB). It always changes the avatar of the signed-in user.',
        body: newAvatar,
        answer: User,
        errors: ["INVALID_AVATAR", "INVALID_AVATAR_IMAGE", "PAYLOAD_TOO_LARGE"],
        notForDemo: true,
      },
      ({ userId, body }) => users.setAvatar(userId, body)
    ),
    remove(
      "/me/avatar",
      {
        summary: "Remove my avatar",
        description: "The app shows the first letter of the name on a color again. Removing an avatar that is not there is not an error.",
        answer: User,
        notForDemo: true,
      },
      ({ userId }) => users.removeAvatar(userId)
    ),
    patch(
      "/me/preferences",
      {
        summary: "Change my preferences (theme, first day of the week, language, notifications)",
        description:
          "Only the fields in the body change, the others keep their value. At least one field is needed. A notification switch that is off means that kind of notification is never created. The demo account does not save the theme and the language, because its visitors share it.",
        body: newPreferences,
        answer: User,
      },
      ({ user, body }) => users.updatePreferences(user, body)
    ),
    get(
      "/me/export",
      {
        summary: "Download all my data",
        description: "One JSON document with the profile (never the password hash) and everything the user owns. The app saves `data` as a .json file.",
        answer: Export,
      },
      ({ userId }) => users.exportData(userId)
    ),
  ],
};
