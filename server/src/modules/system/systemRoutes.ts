import mongoose from "mongoose";
import { z } from "zod";
import { buildName } from "../../core/build.ts";
import { fail } from "../../core/errors.ts";
import { get, type RouteGroup } from "../../core/http/route.ts";
import { REPO_URL } from "../../core/links.ts";
import { allowedOrigins } from "../../core/origins.ts";

// The live smoke test (.github/workflows/live-smoke.yml) waits until it shows the commit just merged
const versionField = z.string().meta({ example: "1ca2479a1b2c3d4e5f60718293a4b5c6d7e8f901" });

const address = (example: string) => z.string().meta({ example });
const FrontPage = z.strictObject({
  name: z.string().meta({ example: "Ledgerling API" }),
  description: z.string().meta({ example: "REST API of Ledgerling, a personal expense tracker" }),
  version: versionField,
  docs: address("https://ledgerling-api.onrender.com/api-docs"),
  health: address("https://ledgerling-api.onrender.com/api/health"),
  app: address("https://ledgerling-ten.vercel.app").nullable(),
  repository: address(REPO_URL),
});

const isDatabaseThere = async () =>
  mongoose.connection.readyState === mongoose.ConnectionStates.connected && Boolean(await mongoose.connection.db?.admin().ping());

export const systemRoutes: RouteGroup = {
  path: "/",
  tag: "Health",
  description: "Is the server running?",
  access: "public",
  routes: [
    get(
      "/health",
      {
        summary: "Check that the API is running, and which build answers",
        description:
          "`version` is the Git commit Render deployed (`RENDER_GIT_COMMIT`), or the time this server started when it runs outside Render. Never rate-limited.",
        answer: z.strictObject({ version: versionField }),
      },
      () => ({ version: buildName() })
    ),
    get(
      "/ready",
      {
        summary: "Check that the database answers too",
        description: "503 while the server runs but cannot reach its database.",
        answer: z.strictObject({ database: z.literal("ready") }),
        errors: ["DATABASE_UNAVAILABLE"],
      },
      async () => {
        if (!(await isDatabaseThere())) throw fail("DATABASE_UNAVAILABLE", "The database is not available right now, please try again");
        return { database: "ready" };
      }
    ),
    get(
      "/",
      {
        summary: "The front page of the API, with links to the docs, the health check and the code",
        description:
          "What a browser shows at the base URL. No token needed. `version` is the same as in `/health`; `app` is the first address of `CLIENT_URL`.",
        answer: FrontPage,
      },
      // The addresses are built from the request, so they are right on Render and on localhost alike
      ({ req }) => {
        const origin = `${req.protocol}://${req.get("host")}`;
        return {
          name: "Ledgerling API",
          description: "REST API of Ledgerling, a personal expense tracker",
          version: buildName(),
          docs: `${origin}/api-docs`,
          health: `${origin}/api/health`,
          app: allowedOrigins()[0] ?? null,
          repository: REPO_URL,
        };
      }
    ),
  ],
};
