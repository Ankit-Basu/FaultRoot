# FaultRoot

By [Ankit Basu](https://github.com/Ankit-Basu)

When something breaks in production, the first question is usually "what changed?" FaultRoot answers it. It takes an alert, follows the map of which service relies on which, and ranks the recent deploys, migrations, config changes and feature flags that could have caused the problem.

**[Open the live demo](https://faultroot.onrender.com).** It runs on a free server that sleeps when nobody is using it, so the first visit can take about a minute. The online shop in it is made up. The live checks and commits come from my real projects.

![The overview page, with a failing checkout service at ground level. The services it affects branch upwards and the services it relies on grow down as roots. A path is lit from checkout to the most likely cause, a database migration.](docs/screenshots/overview-dark.webp)

The failing service sits on the ground line. Everything that relies on it grows above, and everything it relies on grows below, one soil layer per step. The lit root leads to the most likely cause.

## Features

**Incidents**

- An alert opens an incident. The same alert arriving again adds to that incident, so 50 alerts about one problem are still one incident.
- An incident goes from open to acknowledged to resolved, and people can add notes on the way. Every step is saved on a timeline with a name and a time.
- Resolving an incident records what fixed it and, if known, which change caused it.
- A resolved incident has a post-mortem draft to copy or download as Markdown.

**Finding the cause**

- Changes from the 24 hours before the incident are ranked, both on the failing service and on services up to three steps below it.
- Each score is split into its three parts, with a sentence saying how the change could have reached the failing service.
- The 24 hours before the incident can be rewound or replayed, to see which changes had been made by then.
- The app says what it could not check. A service that has never reported a change is marked "No history", because silence from it proves nothing.

**Live data**

- Link a service to a public GitHub repository, and its commits are recorded as deploys, each with a link to GitHub. New ones arrive every 10 minutes, or at once with **Get latest commits**.
- Give a service a web address, and FaultRoot visits it every minute. If it fails twice in a row, an incident opens by itself, with the newest commits already ranked.
- When the service answers again, the timeline says so. The incident stays open until a person says what the cause was.

**Services and changes**

- A map shows every service and what it relies on. Choosing one shows what would be affected if it failed, and where the cause could be.
- Services can be added, edited and deleted, along with what each one relies on.
- Changes can be recorded by hand or sent from a pipeline, and filtered by service and kind.
- A 30-day view puts what broke above what changed. A change confirmed as a cause links to its incident.
- The overview shows the average time to acknowledge and to resolve, what caused past incidents, and how often the first suspect turned out to be right.

It also has light and dark themes, a command menu (Ctrl K), and layouts for phone, tablet and desktop. If your system is set to reduce motion, the animations are off.

|                                                                                                                   |                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| ![An incident with its ranked likely causes and score breakdown](docs/screenshots/incident-dark.webp)             | ![The same incident rewound to almost two hours before it broke, when checkout was still working](docs/screenshots/rewind-dark.webp) |
| ![The service map, showing the four services affected if payments-db fails](docs/screenshots/services-light.webp) | ![The last 30 days, with incidents above the ground and changes below it](docs/screenshots/changes-light.webp)                       |
| ![A resolved incident with its post-mortem draft and timeline](docs/screenshots/postmortem-light.webp)            | ![The overview page in the light theme](docs/screenshots/overview-light.webp)                                                        |
| ![Live checks of three real websites, beside the list of incidents](docs/screenshots/live-checks-light.webp)      | ![Linking a service to its GitHub repository and the address to check](docs/screenshots/link-service-dark.webp)                      |

The same pages on a phone:

<p>
  <img src="docs/screenshots/phone-dark.webp" alt="The overview page on a phone" width="24%">
  <img src="docs/screenshots/phone-causes-dark.webp" alt="An incident's ranked likely causes on a phone" width="24%">
  <img src="docs/screenshots/phone-services-dark.webp" alt="The service map on a phone, showing what fails with payments-db" width="24%">
  <img src="docs/screenshots/phone-changes-dark.webp" alt="The last 30 days of incidents and changes on a phone" width="24%">
</p>

## Technologies

| Part     | Used                                                                                    |
| -------- | --------------------------------------------------------------------------------------- |
| Database | MongoDB with Mongoose 9                                                                 |
| API      | Node.js, Express 5, Zod 4 for validation, Helmet                                        |
| Frontend | React 19, React Router 7, TanStack Query 5, Vite 8                                      |
| Design   | Tailwind CSS 4, shadcn/ui, GSAP, Motion, three components from React Bits, Lucide icons |
| Tests    | Vitest, Supertest, an in-memory MongoDB, Testing Library                                |
| Language | TypeScript throughout                                                                   |

## Run it

You need **Node.js 22.13 or newer** and **MongoDB** on port 27017. If you have Docker but not MongoDB, `docker compose up -d` starts it.

```bash
git clone https://github.com/Ankit-Basu/FaultRoot.git
cd FaultRoot
npm install
npm run seed
npm run dev
```

Then open <http://localhost:5173>. The API runs on port 4000.

`npm run seed` fills an empty database with a demo online shop: 12 services, a history of changes, and two incidents in progress. It also adds four of my real projects, whose commits and checks arrive when the app starts. It stops if the database already has data. `npm run seed:reset` **deletes everything in that database** and starts again.

No API keys are needed. GitHub allows 60 requests an hour without one, which is enough for these projects. With more repositories, set `GITHUB_TOKEN`; it needs no permissions. To change this, the port or the database address, copy `server/.env.example` to `server/.env` and edit it.

| Command             | What it does                                  |
| ------------------- | --------------------------------------------- |
| `npm run dev`       | Runs the API and the frontend, with reloading |
| `npm test`          | Runs all tests                                |
| `npm run lint`      | Checks code rules and formatting              |
| `npm run typecheck` | Checks types                                  |
| `npm run build`     | Builds both parts into `dist` folders         |
| `npm start`         | Runs the built app on port 4000               |

The API tests download a MongoDB program the first time they run. They never touch your own database.

### Put it online

After `npm run build`, one Express server runs everything: it answers `/api` and serves the built frontend. [render.yaml](render.yaml) sets this up as a free web service on [Render](https://render.com), with the data in a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster:

1. Create a cluster in Atlas and a database user that can read and write only the `faultroot` database.
2. In Render, choose **New**, then **Blueprint**, and pick this repository. Paste the connection string when it asks for `MONGODB_URI`, with `/faultroot` as the database name.
3. In Atlas, allow the outbound addresses that Render lists for the service.
4. For the commits, create a [fine-grained GitHub token](https://github.com/settings/personal-access-tokens/new) with no permissions, and add it to the service as `GITHUB_TOKEN`. GitHub counts requests without a token by address, and Render's addresses are shared, so the 60 an hour may already be used up.

This setup is a **public demo**. It deletes everything in that database and loads the demo data again each time the server starts, because the demo's dates are relative to now. It also sets `DEMO_MODE`, which limits each visitor to 30 changes a minute and stops them from choosing the repositories and addresses that the server contacts. Free services sleep after 15 quiet minutes, so the first visit after that can take about a minute.

### Try it

1. Open the checkout incident and compare the suspects. Selecting one lights its path.
2. Under the tree, drag the handle back or press **Replay** to watch the day before it broke.
3. Press **Acknowledge**, then **This was the cause** on the first suspect, and resolve the incident.
4. Read the post-mortem draft it writes.
5. Press **Send test alert** twice with the same details. The second alert joins the first incident.
6. Open **Services** and choose payments-db to see what would fail with it.

To see an incident open by itself, start a small website in a second terminal:

```bash
node -e "require('http').createServer((req, res) => res.end('ok')).listen(4321)"
```

Add a service with the address `http://localhost:4321` and any public repository. Once it shows as answering, stop the website. The incident opens within about a minute and a half, and any commits from the last 24 hours are ranked as suspects.

## Architecture

```mermaid
flowchart LR
    tools[Monitoring tools and pipelines] -->|alerts, changes| routes
    outside[GitHub and websites] -->|commits, health| live
    browser[React app] -->|/api| routes
    subgraph Express
        routes[Routes: check the input] --> operations[Operations: read and write]
        live[Live updates: on a timer] --> operations
        operations --> domain[Domain: rules with no database]
    end
    operations --> db[(MongoDB)]
```

```text
server/src
  http/         routes and the one error handler
  schemas/      what each request is allowed to contain
  operations/   one function per thing the app can do
  domain/       graph walk, ranking, coverage and post-mortem, as plain functions
  sources/      reads commits from GitHub
  live.ts       runs the commit import and the health checks on a timer
  models/       collections and indexes
  seed/         demo data
client/src
  api/          typed requests and caching
  features/     the investigation view, incidents, changes, services
  pages/        one file per address
  components/   shared parts; ui/ is from shadcn/ui, react-bits/ is from React Bits
```

A route checks its input, calls one operation and sends the result. The rules that matter most, such as how suspects are ranked, are plain functions in `domain/` that can be tested without a database. Every failure passes through one error handler, so all errors have the same shape.

### How suspects are scored

| Part           | Points   | Rule                                                                               |
| -------------- | -------- | ---------------------------------------------------------------------------------- |
| Timing         | up to 50 | Halves for every hour between the change and the incident                          |
| Closeness      | up to 35 | 35 on the failing service, 18 one step away, 12 two steps away, 9 three steps away |
| Kind of change | up to 15 | Migration 15, infrastructure 12, config 12, deploy 10, feature flag 8              |

For example, the migration in the screenshot happened 9 minutes before the incident (45), two steps away (12), and is a migration (15), so it scores 72. The score puts suspects in order. It is not a probability.

[docs/DESIGN.md](docs/DESIGN.md) explains the main decisions and what was given up for each.

### API

| Method and path                        | Purpose                                                          |
| -------------------------------------- | ---------------------------------------------------------------- |
| `POST /api/alerts`                     | Open an incident (201), or add to the one already active (200)   |
| `GET /api/incidents`                   | List incidents, optionally by `status`                           |
| `GET /api/incidents/:id`               | One incident with its timeline                                   |
| `GET /api/incidents/:id/investigation` | Ranked suspects, affected services and what could not be checked |
| `POST /api/incidents/:id/acknowledge`  | Take ownership                                                   |
| `POST /api/incidents/:id/notes`        | Add a note to the timeline                                       |
| `POST /api/incidents/:id/resolve`      | Record the fix and the confirmed cause                           |
| `GET /api/incidents/:id/postmortem`    | Post-mortem draft in Markdown, once resolved                     |
| `GET`, `POST /api/changes`             | List changes by `service` and `type`, or record one              |
| `POST /api/changes/import`             | Fetch new commits from GitHub, for all services or one           |
| `GET`, `POST /api/services`            | List or add services                                             |
| `PATCH`, `DELETE /api/services/:id`    | Edit or remove a service                                         |
| `GET /api/metrics?days=30`             | Response times and causes                                        |
| `GET /api/health`                      | Whether the database is connected                                |

With the demo data loaded, a deploy script could report itself like this:

```bash
curl -X POST http://localhost:4000/api/changes \
  -H "Content-Type: application/json" \
  -d '{"service":"payments","type":"deploy","summary":"Release 2.15.0","author":"Meera"}'
```

Errors always look like this, with `details` when particular fields are wrong:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some fields are not valid.",
    "details": [{ "field": "author", "message": "This field is required." }]
  }
}
```

## Testing

There are 171 tests: 105 for the server and 66 for the client. The API tests send real HTTP requests to the app and use a real MongoDB in memory, so they cover validation, queries and indexes together. One of them sends several identical alerts at the same moment and checks that only one incident opens. The health checks are tested against a small web server that the tests start and break. The client tests run the real pages and replace only the network. GitHub's answers are replaced in both, so the tests work offline.

GitHub Actions is set up to run linting, type checks, tests and builds on every push to `main`.

## Known limitations

- **There is no sign-in.** Anyone who can reach the API can use it, and names are typed in by hand. The public demo setup limits how often each visitor can write, but it does not keep anyone out, so do not use it for real incidents.
- **The scoring weights are a starting judgement, not learned from data.** The demo's "first suspect was right" figure comes from made-up incidents, so it shows how the measure works, not how accurate the ranking is.
- **Every commit counts as a deploy, at the time it was committed.** A commit that was never released can still be a suspect, and one released long after it was written can be missed. Reading GitHub's deployment records would fix both.
- **Health checks run from one place, once a minute.** If FaultRoot's own connection fails, every checked service looks down. If FaultRoot is asleep or stopped, nothing is checked.
- **Outside the public demo, anyone who can reach the API can choose which addresses it visits**, including private ones on the same network. That needs sign-in and a list of allowed addresses before real use.
- **It only knows about changes that are reported to it or linked.** It does not read logs or metrics, and a cause that is not a change, such as a traffic spike, will not appear.
- **An alert that returns after its incident is resolved opens a new incident.** The two are not linked.
- **Alerts with different titles open separate incidents**, even if they have the same cause.
- **Lists show the newest 100 entries.** There are no further pages yet.
- **Incidents refresh every 10 seconds, not instantly.** The list of suspects refreshes only when you come back to the page or change something, so a change reported late may not show up straight away.

## AI development experience

### Claude Code

Most of this project was built with Claude Code, including the first version of the code, the tests, the interface and most of this document. It later added the rewind, the service map, the 30-day view, the GitHub commits and the health checks. The work went in this order: pick the problem, write the ranking rules as tested functions, add the API, then build the interface and check it in a real browser.

Checking the result found problems that reading the code had not:

- A test meant to prove that two alerts arriving together open only one incident still passed with the protection removed. It was replaced with tests that fail without it.
- After acknowledging an incident, your name was not remembered for the next form. A test that delays the server's reply reproduced it.
- `npm install` left out files needed on other operating systems, because of a version overlap between two tools. Pinning one version fixed it.
- Clicking a mark in the 30-day view went to the right change but did not highlight it, because browsers do not update that kind of link style inside a single-page app. A check in a real browser found it, and a test now covers it.
- Made-up data had hidden a problem. The first incident with commits from a busy repository listed all 29 suspects, one below the other. The page now starts with the likeliest five.

### Code0

**1. Understanding how duplicate alerts are handled**

- **Task:** I asked Code0 to trace what happens when the same alert arrives twice, from the route to the database, and what happens if both arrive at the same moment.
- **How it helped:** It followed the request through each file and explained how the unique index and the retry work together. It also found a bug nobody had asked about. The server started without waiting for its database indexes, so if the unique index could not be built, duplicate incidents were possible and no error was shown.
- **Checked with Claude Code:** All 14 file and line references tested were correct. The bug was real: on a test database where the index could not be built, 20 identical alerts opened 5 incidents instead of 1.
- **What I checked myself:** I ran a startup check, a script written with Claude Code, before the fix. The server started normally on a database where the unique index could not be built, and 20 identical alerts opened 5 incidents.
- **Outcome:** A clear picture of the alert route, and a real bug to fix in tasks 2 and 3.

![Code0 tracing an alert from the route to the database, naming each file and line](docs/screenshots/code0/trace.png)

![Code0 explaining the race between two alerts, then warning that the server does not wait for the index](docs/screenshots/code0/caveats.png)

**2. Planning the fix**

- **Task:** I asked Code0 to make the server wait for its indexes and stop with a clear error if one cannot be built. I asked for a plan first, a failing test before the fix, and a small change.
- **How it helped:** It checked how Mongoose behaves when an index fails to build, then planned a change to three files. It explained why it chose `createIndexes()` over `init()`, which keeps its first result and cannot be run again. It also listed the risks and what the plan would not cover.
- **Checked with Claude Code:** What it said about Mongoose is true for the version used here.
- **What I did myself:** I approved the plan and had it built on a separate branch, so `main` did not change until the code had been checked.
- **Outcome:** A plan with two tests, one new function and one new step at startup.

![Code0's plan for the fix, with the tests first](docs/screenshots/code0/plan.png)

**3. Writing the tests and the fix**

- **Task:** I had Code0 carry out the approved plan.
- **How it helped:** Its Test Writer agent drafted two tests. Code0 ran them, saw them fail, wrote `server/src/database.ts`, and added the step to `server/src/index.ts`. It then ran the tests, type checks and linter, and said clearly that it had not been able to try a real startup.
- **What it got wrong:** It ended by saying that the seed script does not wait for indexes. It does, in `prepareDatabase` in `server/src/seed/run.ts`.
- **Checked with Claude Code:** The first failure proved little, because the file being tested did not exist yet. So the fix was switched off in a copy of the project, and both tests failed as they should. On a clean database, 20 identical alerts sent at once opened 1 incident.
- **What I checked myself:** I covered the part Code0 could not, by running the startup check from task 1 again. This time the server refused to start and said why. I also ran the server tests with the fix in place, and all 73 passed.
- **Outcome:** The bug is fixed, and two new tests protect the fix.

The startup check, before and after:

```text
Before: The API started anyway. 20 identical alerts opened 5 incident(s). It should be 1.
After:  Could not build the database indexes, so the API was not started.
        The API refused to start (exit code 1).
```

![Code0 adding the new step to the server's startup file](docs/screenshots/code0/fix.png)

![Code0's summary of what changed, with all 73 server tests passing](docs/screenshots/code0/result.png)

## Licence

[MIT](LICENSE), copyright 2026 Ankit Basu
