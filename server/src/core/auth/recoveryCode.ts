import { randomInt } from "node:crypto";
import { hashPassword } from "./passwords.ts";

// The code that opens an account whose password was forgotten: 16 signs in four groups, like "7KQM-X2RT-9BHW-C4NE". Without
// 0, 1, I, L and O, which look like each other on paper. There are about 10^23 of them, so nobody finds one by trying.
const SIGNS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const GROUPS = 4;
const GROUP_LENGTH = 4;

const group = () => Array.from({ length: GROUP_LENGTH }, () => SIGNS[randomInt(SIGNS.length)]).join("");
export const newRecoveryCode = () => Array.from({ length: GROUPS }, group).join("-");

// However somebody types it: small letters, spaces and missing dashes are fine
export const plainCode = (typed: string) => typed.toUpperCase().replace(/[^0-9A-Z]/g, "");

// Like a password, only its hash is kept. The code itself is shown once.
export const hashCode = (code: string) => hashPassword(plainCode(code));
