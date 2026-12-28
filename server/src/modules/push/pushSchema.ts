import { z } from "zod";
import { say } from "../../core/errors.ts";
import { idField } from "../../core/http/answers.ts";
import { withId } from "../../core/http/params.ts";
import { language } from "../users/userSchema.ts";

// The services of the browsers that carry the messages. The server calls the address a client gives it, so it takes no other
// one: nobody can make it call a machine of their choice.
const SERVICES = ["fcm.googleapis.com", ".push.services.mozilla.com", ".notify.windows.com", ".push.apple.com"];

function isPushService(address: string): boolean {
  if (!URL.canParse(address)) return false;
  const { protocol, hostname, port, username, password } = new URL(address);
  const isKnown = SERVICES.some((service) => (service.startsWith(".") ? hostname.endsWith(service) : hostname === service));
  return protocol === "https:" && isKnown && port === "" && username === "" && password === "";
}

const NO_ENDPOINT = say("PUSH_ADDRESS_INVALID", "This is not the address of a known push service");
const NO_KEYS = say("VALIDATION_ERROR", "The keys of the device are missing or wrong");
// The sizes a browser makes: a point on a curve (65 bytes) and a secret (16 bytes), in base64url
const key = (length: number) => z.string(NO_KEYS).regex(new RegExp(`^[\\w-]{${length}}=*$`), NO_KEYS);

export const newDevice = z.object({
  endpoint: z.string(NO_ENDPOINT).max(1000, NO_ENDPOINT).refine(isPushService, NO_ENDPOINT).meta({ example: "https://fcm.googleapis.com/fcm/send/dQw4w9WgXcQ" }),
  keys: z.object({ p256dh: key(87), auth: key(22) }, NO_KEYS).meta({
    example: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" },
  }),
  name: z.string().trim().max(60).default("").meta({ example: "Chrome · Android" }),
  language: language.meta({ description: "The messages are written in it", example: "vi" }),
});

export const deviceId = withId("DEVICE_NOT_FOUND", "Device not found");

export const Device = z.strictObject({ _id: idField, name: z.string().meta({ example: "Chrome · Android" }) });
export const publicKey = z.strictObject({
  publicKey: z.string().meta({ example: "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U" }),
});
export const testSent = z.strictObject({ sent: z.literal(true) });
