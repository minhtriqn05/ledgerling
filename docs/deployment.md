# Deployment

| Part | Host | Address |
|------|------|---------|
| App (React build) | Vercel | https://ledgerling-ten.vercel.app |
| API + Socket.IO | Render (free web service) | https://ledgerling-api.onrender.com/api ([docs](https://ledgerling-api.onrender.com/api-docs), [health](https://ledgerling-api.onrender.com/api/health)) |
| Database | MongoDB Atlas (free M0 cluster) | private connection string in Render's environment |

A push (or a merged pull request) to `main` deploys both sides by itself; the
[live smoke workflow](../.github/workflows/live-smoke.yml) then checks the live site.

## 1. MongoDB Atlas

1. Create a free **M0** cluster.
2. **Database Access** → add a database user with a long generated password and the role *Read and write to any
   database* (or only the `ledgerling` database).
3. **Network Access** → allow the addresses Render uses. On the free plan Render has no fixed outgoing address, so the
   simple choice is `0.0.0.0/0`; the database user and its password are then the protection, so keep them secret.
4. **Connect → Drivers** gives the connection string. Add the database name before the `?`:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/ledgerling?retryWrites=true&w=majority`.

The API creates the collections and the indexes the first time it connects. It needs a replica set, because every write is a
transaction: every Atlas cluster is one. A MongoDB on your own computer has to be started as one
(`mongod --replSet rs0`, then once `rs.initiate()` in `mongosh`).

## 2. Render (API)

Create a **Web Service** from the GitHub repository:

| Setting | Value |
|---------|-------|
| Root directory | `server` |
| Runtime | Node (version 24 is taken from `engines` in `server/package.json`) |
| Build command | `npm ci` |
| Start command | `npm start`. It keeps the memory of Node.js small enough for the 512 MB of the free plan (`--max-old-space-size` in `server/package.json`) |
| Health check path | `/api/health` |
| Auto-deploy | on, from `main` |

Environment variables (**Environment** tab):

| Name | Value |
|------|-------|
| `MONGODB_URI` | the Atlas connection string |
| `JWT_SECRET` | a long random string, e.g. from `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `CLIENT_URL` | `https://ledgerling-ten.vercel.app` (add more addresses separated by commas, e.g. a preview domain) |
| `NODE_ENV` | `production` |
| `LOG_LEVEL` | `info` (optional): `debug`, `info`, `warn` or `error` |

`PORT` and `RENDER_GIT_COMMIT` are set by Render. The server stops at start-up with a clear message when a required
variable is missing, so a wrong setting shows in the deploy log instead of as errors later.

The free plan sleeps after 15 minutes without requests; the next request wakes it in about 30–60 seconds. The app shows
a "waking up" message while it waits, and the last numbers of a device that has used it before. The landing page and the
login wake the server in the background, so it is often awake by the time somebody signs in. The health check is never
rate-limited.

## 3. Vercel (app)

Import the repository as a new project:

| Setting | Value |
|---------|-------|
| Root directory | `client` |
| Framework preset | Vite |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node.js version | 24.x (from `engines`) |

Environment variables:

| Name | Value |
|------|-------|
| `VITE_API_URL` | `https://ledgerling-api.onrender.com/api` |
| `VITE_SITE_URL` | optional, only for a custom domain (the canonical link and share cards use it) |

`client/vercel.json` rewrites every path to `index.html` (so a refresh on `/transactions` works) and adds security
headers. A `VITE_*` variable is read at build time: after changing it, redeploy.

## 4. The demo account and an admin

Both are made from your own computer against the production database, never by the API:

```bash
cd server
# server/.env holds the production MONGODB_URI and a DEMO_PASSWORD for this run
npm run seed                               # creates or refreshes demo@example.com
npm run make-admin -- you@example.com      # the account must exist already
```

An account made an admin this way is the **owner**: nobody can disable it, delete it or take the role away, not even through the API.
The owner appoints other admins in the app.

Running the seed again moves the sample dates up to today and only rebuilds the demo user's documents. Check it with
`curl -X POST https://ledgerling-api.onrender.com/api/auth/demo` (200 with a token).

A forgotten password needs no mail service: every account has a recovery code, and an admin can give out a link that works once.

After a deploy the server looks after the data by itself. A change of the whole database, such as removing an index that is not used
any more, is a migration that you start yourself, in the same way:

```bash
npm run migrate                            # shows what would change, writes nothing
npm run migrate -- --apply                 # does it
```

## 5. Notifications and the Android app

- **Keys.** The server makes its own pair of VAPID keys the first time it needs one and keeps it in the database, the private one
  encrypted with a key that comes from `JWT_SECRET`. There is nothing to set. After a new `JWT_SECRET` it makes a new pair, and
  every device signs up again the next time the app is opened there.
- **Waking up.** A server that sleeps reminds nobody. `crons` in `client/vercel.json` calls `client/api/wake.js` at 7:00, 19:00,
  20:00 and 21:00 Vietnam time, which asks the API for its health. On the free plan of Vercel each line runs once a day, somewhere
  within its hour, so a reminder comes "around" the hour somebody chose. The server then looks for what is due, and again every ten
  minutes while it is awake. Looking twice sends nothing twice.
- **Android.** `client/public/.well-known/assetlinks.json` names the app and the fingerprint of the key it is signed with. Only with
  this file on the live site does the app open without an address bar and ask for notifications under its own name. Android may
  remember an earlier answer for some days.

## 6. Redeploy and roll back

| Need | How |
|------|-----|
| Deploy a change | merge into `main`; Render and Vercel build it by themselves |
| Redeploy without a change | Render: **Manual Deploy → Deploy latest commit**. Vercel: **Deployments → … → Redeploy** |
| After changing an environment variable | Render restarts by itself; Vercel needs a redeploy |
| Roll back | Render: **Events → an older deploy → Rollback**. Vercel: **Deployments → an older one → Promote to Production** |
| See which commit is live | `curl https://ledgerling-api.onrender.com/api/health` shows `data.version` |

## 7. Changing an address

The public addresses of the app, the API and the repository belong to two files that have to agree:
`client/src/config/links.ts` and `server/src/core/links.ts` (Vercel and Render each get only their own folder). After a
change there:

1. `npm run docs:sync` writes the new addresses into the documents and the three `package.json` files.
2. `npm run docs:check` names every other place that still has an old one: the example of `GET /api` in
   `server/src/modules/system/systemRoutes.ts`, `live-smoke.yml`, the issue forms and the `.env.example` files.
3. `npm run docs:links` opens every address once.

The picture and the link of a shared page use the production address Vercel gives each build, or `VITE_SITE_URL` when it
is set.

## 8. After a deploy

The live smoke workflow does this automatically; by hand it is:

```bash
curl -s https://ledgerling-api.onrender.com/api/health          # 200, version = the new commit
curl -s -o /dev/null -w "%{http_code}\n" https://ledgerling-ten.vercel.app/   # 200
cd client && npm run test:e2e:live                                # the full live check
```

It opens the public pages, the picture of a shared link, the front page of the API, its health and its documentation, and
then plays the main flow of the app.

`test:e2e:live` makes one temporary account through the public API and deletes it at the end.
