import { emitDataChanged } from "../services/realtimeService.js";

// Says which resources changed, after any request that wrote to them and succeeded: to the device that sent it in the
// answer (the X-Changed header), to the other devices of the user with an event. Each one then loads what it shows of them.
// It sits in front of a whole router (routes/index.js), so a new route can never forget it. req.user is set later,
// by requireAuth inside that router, so it is read when the answer has been sent.
// A debt or a savings write also changes transactions (and so the wallets): that is why there can be several.
export function liveChanges(...resources) {
  return (req, res, next) => {
    if (req.method !== "GET") {
      res.set("X-Changed", resources.join(","));
      res.on("finish", () => {
        if (!req.user || res.statusCode >= 400) return;
        for (const resource of resources) emitDataChanged(req.user.id, resource, { except: req.get("X-Socket-Id") });
      });
    }
    next();
  };
}
