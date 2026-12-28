import { deleted } from "../../core/http/answers.ts";
import { get, post, put, remove, type RouteGroup } from "../../core/http/route.ts";
import { Device, deviceId, newDevice, publicKey, testSent } from "./pushSchema.ts";
import * as push from "./pushService.ts";

export const pushRoutes: RouteGroup = {
  path: "/push",
  tag: "Push messages",
  description: "The devices that show the notifications also while the app is closed (Web Push)",
  access: "user",
  routes: [
    get(
      "/key",
      { summary: "The public key a browser needs to say yes to the messages of this server", answer: publicKey },
      push.publicKeyOf
    ),
    put(
      "/devices",
      {
        summary: "Send my notifications to this device",
        description:
          "The app calls it each time it is opened on a device that said yes, so it is safe to repeat. At most 10 devices for each user: one more takes the place of the one that has not been used for the longest time. Only addresses of the push services of Google, Mozilla, Microsoft and Apple are taken. The demo account is shared, so it has no devices.",
        body: newDevice,
        answer: Device,
        errors: ["PUSH_ADDRESS_INVALID", "VALIDATION_ERROR"],
        notForDemo: true,
      },
      ({ userId, body }) => push.saveDevice(userId, body)
    ),
    remove(
      "/devices/:id",
      { summary: "Send nothing more to this device", description: "Logging out does it too.", params: deviceId, answer: deleted, errors: ["DEVICE_NOT_FOUND"] },
      ({ userId, params }) => push.removeDevice(userId, params.id)
    ),
    post(
      "/devices/:id/test",
      {
        summary: "Send a message to this device to try it out",
        description: "A real one, at most one every 5 seconds.",
        params: deviceId,
        answer: testSent,
        errors: ["DEVICE_NOT_FOUND"],
      },
      ({ userId, params }) => push.testDevice(userId, params.id)
    ),
  ],
};
