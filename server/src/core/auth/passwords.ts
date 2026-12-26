import bcrypt from "bcryptjs";

const SALT_ROUNDS = 10;

// Only this hash is ever stored, never the password
export const hashPassword = (password: string) => bcrypt.hash(password, SALT_ROUNDS);

export const isPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

// The hash of no account, to compare with when an email is unknown: login then takes as long as for a wrong password. A
// quicker answer would tell an attacker which emails are registered.
export const UNKNOWN_USER_HASH = bcrypt.hashSync("no account has this password", SALT_ROUNDS);
