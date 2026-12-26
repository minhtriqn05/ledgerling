import { change } from "../../core/db/change.ts";
import type { Language } from "../../core/languages.ts";
import { addMissingDefaults } from "../categories/categoryService.ts";
import User from "./User.ts";

// Brings the data of an account made by an older version of the app up to date. It runs once per account, in requireAuth,
// on the first request of the updated app, before anything reads the data. A new account starts up to date (register).
// Nothing a user entered is changed or lost: a step only adds what the account is missing. All of it is one change, so two
// requests of the same person cannot both do it halfway.

// The version an account has once it is up to date (User.dataVersion). A new step raises it.
//   1: the new default categories, the debt ones and the savings one among them. The older defaults stay, with their
//      transactions. (The savings of older goals need nothing: a contribution without a wallet counts in the default wallet.)
export const DATA_VERSION = 1;

// `language` names the categories that are added (the language the person uses the app in)
export const upgradeAccount = (userId: string, language: Language) =>
  change(userId, async () => {
    await addMissingDefaults(userId, language);
    // $max: a request that finishes later never lowers the version again
    await User.updateOne({ _id: userId }, { $max: { dataVersion: DATA_VERSION } });
  });
