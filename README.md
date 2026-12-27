# FaultRoot

When something breaks in production, the first question is usually "what changed?" FaultRoot is an incident tracker built around that question. It takes an alert, follows the map of which service relies on which, and ranks the recent deploys, migrations, config changes and feature flags that could have caused the problem.

**Demo video:** [Watch the 83-second walkthrough](https://drive.google.com/file/d/1hUmvhMoxuR2-AOX86NA2P9UmhquJpvuT/view?usp=sharing). It has captions, and the voice is computer-made.

**Live demo:** <https://faultroot.onrender.com>. It is on a free server that sleeps when nobody is using it, so the first visit can take about a minute.

**Code0:** I used the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) to trace how alerts are handled. It found a real bug in how the server starts, planned the fix, and wrote it with tests. [See the three tasks](#how-i-used-code0).

![The overview page, with a failing checkout service at ground level. The services it affects branch upwards and the services it relies on grow down as roots. A path is lit from checkout to the most likely cause, a database migration.](docs/screenshots/overview-dark.webp)

Here checkout is failing. The services above it are affected, the ones below are what it relies on, and the lit path leads to the most likely cause. The shop is made up. The live checks and commits in the demo come from my real projects.

## Demo video

[![A short preview of the demo video: checkout is failing, its likely causes are scored, a new release is ranked first, and a post-mortem is drafted.](docs/demo-preview.webp)](https://drive.google.com/file/d/1hUmvhMoxuR2-AOX86NA2P9UmhquJpvuT/view?usp=sharing)

This is a silent preview. Click it to watch the full video, which records an alert from the moment it arrives until the incident is resolved.

## Features

- Opens an incident from an alert. If the same alert arrives again, it joins the incident that is already open.
- Ranks the changes made in the 24 hours before the incident, on the failing service and on anything up to three steps below it. Each score shows how it was worked out and how the change could have reached the failing service.
- Rewinds and replays those 24 hours, so you can see which changes had been made by then.
- Shows what it could not check. A service that has never reported a change is marked "No history" and is not ruled out.
- Takes an incident from open to acknowledged to resolved, with notes and a timeline. After that it drafts a post-mortem to copy or download as Markdown.
- Reads commits from public GitHub repositories every 10 minutes and records them as deploys.
- Visits each service's web address every minute, and opens an incident if it fails twice in a row.
- Maps every service and shows what would be affected if one of them failed. Services can be added, edited and deleted.
- Lists changes by service and kind. They can be typed in or sent by a deploy script, and a 30-day chart shows them under the incidents.
- Shows the average time to acknowledge and to resolve, what caused past incidents, and how often the first suspect was right.

It works on phones, tablets and desktops, in light and dark themes. Ctrl K opens a command menu. Animations are off if your system asks for reduced motion.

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
| AI tools | [Code0](#how-i-used-code0) and [Claude Code](#how-i-used-claude-code)                   |

## Setup

You need Node.js 22.13 or newer, and MongoDB on port 27017. If you have Docker but not MongoDB, `docker compose up -d` starts it.

```bash
git clone https://github.com/Ankit-Basu/FaultRoot.git
cd FaultRoot
npm install
npm run seed
npm run dev
```

Then open <http://localhost:5173>. The API runs on port 4000.

`npm run seed` fills an empty database with a demo shop of 12 services, a history of changes and two open incidents. It also adds four of my real projects, whose commits and checks arrive once the app is running. If the database already has data, it stops. `npm run seed:reset` **deletes everything in that database** and loads the demo again.

You don't need any API keys. GitHub allows 60 requests an hour without one, which is enough here. For more repositories, set `GITHUB_TOKEN` to a token with no permissions. That setting, the port and the database address go in `server/.env`, which you can copy from `server/.env.example`.

| Command             | What it does                                  |
| ------------------- | --------------------------------------------- |
| `npm run dev`       | Runs the API and the frontend, with reloading |
| `npm test`          | Runs all tests                                |
| `npm run lint`      | Checks code rules and formatting              |
| `npm run typecheck` | Checks types                                  |
| `npm run build`     | Builds both parts into `dist` folders         |
| `npm start`         | Runs the built app on port 4000               |

The API tests download a copy of MongoDB the first time they run, and never touch your own database.

### Try it

1. Open the checkout incident and select different suspects to see their paths.
2. Under the tree, drag the handle back, or press **Replay** to watch the day before it broke.
3. Press **Acknowledge**, then **This was the cause** on the first suspect, and resolve the incident. The post-mortem draft appears on the same page.
4. Press **Send test alert** twice with the same details. The second one joins the first incident.
5. Open **Services** and choose payments-db to see what would fail with it.

To see an incident open by itself, start a small website in a second terminal:

```bash
node -e "require('http').createServer((req, res) => res.end('ok')).listen(4321)"
```

Add a service with the address `http://localhost:4321` and any public repository. Once it shows as answering, stop the website. The incident opens within about a minute and a half, with any commits from the last 24 hours as suspects.

### Put it online

After `npm run build`, one Express server answers `/api` and serves the frontend. [render.yaml](render.yaml) sets this up on [Render](https://render.com), with the data in [MongoDB Atlas](https://www.mongodb.com/atlas). Both have free plans.

1. In Atlas, create a cluster and a database user that can read and write only the `faultroot` database.
2. In Render, choose **New**, then **Blueprint**, and pick this repository. When it asks for `MONGODB_URI`, paste the connection string with `/faultroot` as the database name.
3. In Atlas, allow the outbound addresses that Render lists for the service.
4. Create a [fine-grained GitHub token](https://github.com/settings/personal-access-tokens/new) with no permissions and add it as `GITHUB_TOKEN`. Without one, GitHub counts requests by address, and Render's addresses are shared with other apps.

This runs a public demo: it **deletes that database and loads the demo data again on every start**, so the dates stay recent. `DEMO_MODE` limits each visitor to 30 changes a minute and stops them from choosing the repositories and addresses that the server contacts.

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

A route checks its input, calls one operation and sends the result. The rules, such as how suspects are ranked, are plain functions in `domain/`, so they can be tested without a database. All errors go through one handler and have the same shape.

[docs/DESIGN.md](docs/DESIGN.md) explains the main decisions and their costs.

### How suspects are scored

| Part           | Points   | Rule                                                                               |
| -------------- | -------- | ---------------------------------------------------------------------------------- |
| Timing         | up to 50 | Halves for every hour between the change and the incident                          |
| Closeness      | up to 35 | 35 on the failing service, 18 one step away, 12 two steps away, 9 three steps away |
| Kind of change | up to 15 | Migration 15, infrastructure 12, config 12, deploy 10, feature flag 8              |

The migration in the first screenshot happened 9 minutes before the incident (45 points), two steps away (12), and is a migration (15), so it scores 72. The score only puts suspects in order. It does not mean a 72% chance.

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

Errors look like this, with `details` when particular fields are wrong:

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

There are 171 tests, 105 for the server and 66 for the client. GitHub Actions runs them on every push to `main`, along with linting, type checks and the build.

The API tests send real HTTP requests to the app and use a real MongoDB in memory. One sends several identical alerts at the same moment and checks that only one incident opens. Two more, written with Code0, check that a missing database index gets built, and that one which cannot be built is reported. The health checks are tested against a small web server that the tests start and break.

The client tests run the real pages and replace only the network. GitHub's answers are replaced everywhere, so the tests work offline.

## Known limitations

- There is no sign-in. Anyone who can reach the API can use it, and names are typed in by hand, so don't use it for real incidents yet.
- Outside the public demo, anyone who can reach the API can also choose which addresses the server visits, including private ones on its network.
- The scoring weights are a judgement, not measured from real incidents. The demo's "first suspect was right" figure comes from made-up incidents, so it says nothing about real accuracy.
- Every commit counts as a deploy at the time it was committed. One that was never released can still be a suspect, and one released much later can be missed. Reading GitHub's deployment records would fix both.
- Health checks run from one place. If FaultRoot loses its own connection, every service looks down, and if it is asleep, nothing is checked.
- It knows only about changes that are linked or reported to it. It doesn't read logs or metrics, so a traffic spike will not appear as a cause.
- Alerts with different titles open separate incidents, even with the same cause. An alert that returns after its incident is resolved opens a new one, and the two are not linked.
- Lists show the newest 100 entries, with no further pages.
- Incidents refresh every 10 seconds. The suspects refresh only when you return to the page or change something.

## AI development experience

I used two AI tools. Code0 did the three tasks below. Claude Code built most of the rest, and its part is described after them.

### How I used Code0

[Code0](https://marketplace.visualstudio.com/items?itemName=frigga.code0) is a VS Code extension that reads a whole repository, answers questions about it, and plans and makes changes.

| Task                                                             | Result                                                      |
| ---------------------------------------------------------------- | ----------------------------------------------------------- |
| [1. Trace a duplicate alert](#1-trace-a-duplicate-alert)         | Found that the server could start without its unique index  |
| [2. Plan the fix](#2-plan-the-fix)                               | A plan I approved, with two tests to write first            |
| [3. Write the tests and the fix](#3-write-the-tests-and-the-fix) | The server now refuses to start if an index cannot be built |

#### 1. Trace a duplicate alert

I asked Code0 to follow an alert from the route to the database, and to explain what happens if the same alert arrives twice at the same moment.

- **How it helped:** It went through each file and explained how the unique index and the retry work together. It also pointed out a bug I had not asked about. The server started without waiting for its database indexes. If the unique index failed to build, duplicate incidents were possible and no error was shown.
- **What I verified:** I ran a startup check, a script written with Claude Code, on a database where the index could not be built. The server started anyway, and 20 identical alerts opened 5 incidents.
- **Checked with Claude Code:** It tested 14 of Code0's file and line references, and all of them were correct.
- **Outcome:** A real bug, fixed in tasks 2 and 3.

![Code0 tracing an alert from the route to the database, naming each file and line](docs/screenshots/code0/trace.png)

![Code0 explaining the race between two alerts, then warning that the server does not wait for the index](docs/screenshots/code0/caveats.png)

#### 2. Plan the fix

I asked Code0 to make the server wait for its indexes and stop with a clear error if one cannot be built. I wanted a plan first, a failing test before the fix, and a small change.

- **How it helped:** It looked up how Mongoose behaves when an index fails to build and planned a change to three files. It chose `createIndexes()` over `init()`, because `init()` keeps its first result and cannot be run again. It also listed the risks and what the plan left out.
- **What I did:** I approved the plan and had it built on a separate branch, so `main` stayed as it was until the code had been checked.
- **Checked with Claude Code:** What Code0 said about Mongoose is true for the version used here.
- **Outcome:** A plan with two tests, one new function and one new step at startup. Code0's own note about it is in [.code0/tasks](.code0/tasks).

![Code0's plan for the fix, with the tests first](docs/screenshots/code0/plan.png)

#### 3. Write the tests and the fix

I had Code0 carry out the plan.

- **How it helped:** Its Test Writer agent drafted two tests. Code0 ran them, saw them fail, wrote [server/src/database.ts](server/src/database.ts) and added the step to [server/src/index.ts](server/src/index.ts). Then it ran the tests, type checks and linter, and said that it had not been able to try a real startup.
- **What I verified:** I ran the startup check again to cover the part Code0 could not. This time the server refused to start and said why. I also ran the server tests, and all 73 passed.
- **Checked with Claude Code:** The tests first failed only because the new file did not exist yet, which proves little. So the fix was switched off in a copy of the project, and both tests failed as they should. On a clean database, 20 identical alerts opened 1 incident.
- **What it got wrong:** It said at the end that the seed script does not wait for indexes. It does, in `prepareDatabase` in [server/src/seed/run.ts](server/src/seed/run.ts).
- **Outcome:** The bug is fixed, and two tests cover it.

The startup check, before and after:

```text
Before: The API started anyway. 20 identical alerts opened 5 incident(s). It should be 1.
After:  Could not build the database indexes, so the API was not started.
        The API refused to start (exit code 1).
```

![Code0 adding the new step to the server's startup file](docs/screenshots/code0/fix.png)

![Code0's summary of what changed, with all 73 server tests passing](docs/screenshots/code0/result.png)

### How I used Claude Code

Claude Code built most of this project, including the first version of the code, the interface, most of the tests and most of this README. It started with the ranking rules as tested functions, then added the API and the interface, and later the rewind, the service map, the GitHub commits and the health checks.

These are some of the problems that testing the result brought up:

- A test meant to prove that two alerts at once open only one incident still passed with the protection removed. It was replaced with tests that fail without it.
- After you acknowledged an incident, your name was not remembered for the next form. A test that delays the server's reply reproduced it.
- `npm install` left out files that other operating systems need, because two tools shared a version range. Pinning one of them fixed it.
- Clicking a mark in the 30-day chart went to the right change but did not highlight it. This showed up only in a real browser, and a test now covers it.
- The first incident with commits from a busy repository listed all 29 suspects at once. The page now starts with the likeliest five.

## Author and licence

Made by [Ankit Basu](https://github.com/Ankit-Basu). Released under the [MIT licence](LICENSE).
