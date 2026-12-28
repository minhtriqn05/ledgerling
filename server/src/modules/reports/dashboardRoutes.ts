import { get, type RouteGroup } from "../../core/http/route.ts";
import { Dashboard, Lookups, whichLists } from "./dashboardSchema.ts";
import { getDashboard, getLookups } from "./dashboardService.ts";
import { oneMonth } from "./reportSchema.ts";

export const dashboardRoutes: RouteGroup = {
  path: "/dashboard",
  tag: "Dashboard",
  description: "One request for a whole screen, or for the lists of a form",
  access: "user",
  routes: [
    get(
      "/",
      {
        summary: "Everything the dashboard shows of a month, with one request",
        description:
          "Each part is exactly the `data` of its own route: `summary` of GET /stats/summary, `daily` of GET /stats/daily, `insights` of GET /insights, `budgets` of GET /budgets, `wallets` of GET /wallets, `goals` of GET /goals and `debts` of GET /debts, as they are now. All in VND. First creates the transactions of my recurring rules that are due up to today.",
        query: oneMonth,
        answer: Dashboard,
        errors: ["MONTH_INVALID"],
      },
      ({ userId, query }) => getDashboard(userId, query)
    ),
  ],
};

export const lookupRoutes: RouteGroup = {
  ...dashboardRoutes,
  path: "/lookups",
  routes: [
    get(
      "/",
      {
        summary: "Several of my lists that fill the choices of a form, with one request",
        description: "Each list is exactly the `data` of its own route (GET /categories, /wallets, /templates, /tags, and `summary` of GET /stats/summary for `month`). Only the lists that were asked for are in the answer.",
        query: whichLists,
        answer: Lookups,
        errors: ["VALIDATION_ERROR", "MONTH_INVALID"],
      },
      ({ userId, query }) => getLookups(userId, query.lists, query.month)
    ),
  ],
};
