import { get, patch, post, type Route } from "../../core/http/route.ts";
import { AdminSite, newAnnouncement, siteSettings } from "./adminSchema.ts";
import * as site from "./siteService.ts";

// What an admin does for everybody at once
export const siteRoutes: Route[] = [
  get("/site", { summary: "Settings of the site and room in the database", answer: AdminSite }, ({ userId }) => site.getSite(userId)),
  patch(
    "/site",
    {
      summary: "Let new people in, or not",
      description: "While it is closed, POST /auth/register answers 403 REGISTRATION_CLOSED. Everybody who has an account goes on as before.",
      body: siteSettings,
      answer: AdminSite,
    },
    ({ userId, body }) => site.openRegistration(userId, body.registrationOpen)
  ),
  post(
    "/announcements",
    {
      summary: "Send a message to everybody",
      description: "It arrives as a notification, a moment after this answer. At most 3 a day (Vietnam time). Disabled accounts and the demo get none.",
      status: 202,
      body: newAnnouncement,
      answer: AdminSite,
      errors: ["ANNOUNCEMENT_LIMIT"],
    },
    ({ userId, body }) => site.announce(userId, body)
  ),
  post(
    "/demo",
    { summary: "Make the demo account as it was at first", description: "It starts a moment after this answer and takes a few seconds.", status: 202, answer: AdminSite },
    ({ userId }) => site.renewDemo(userId)
  ),
];
