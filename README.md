# FaultRoot

When something breaks in production, the first question is usually "what changed?" FaultRoot answers it. It takes an alert, follows the map of which service relies on which, and ranks the recent deploys, migrations, config changes and feature flags that could have caused the problem.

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
- The app says what it could not check. A service that has never reported a change is marked "No history", because silence from it proves nothing.

**Services and changes**

- Services can be added, edited and deleted, along with what each one relies on.
- Changes can be recorded by hand or sent from a pipeline, and filtered by service and kind.
- The overview shows the average time to acknowledge and to resolve, what caused past incidents, and how often the first suspect turned out to be right.

It also has light and dark themes, a command menu (Ctrl K), and layouts for phone, tablet and desktop. If your system is set to reduce motion, the animations are off.

|                                                                                                       |                                                                                                        |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| ![An incident with its ranked likely causes and score breakdown](docs/screenshots/incident-dark.webp) | ![A resolved incident with its post-mortem draft and timeline](docs/screenshots/postmortem-light.webp) |
| ![The overview page in the light theme](docs/screenshots/overview-light.webp)                         | ![The change log, grouped by day](docs/screenshots/changes-light.webp)                                 |

<img src="docs/screenshots/phone-dark.webp" alt="The overview page on a phone" width="280">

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

`npm run seed` fills an empty database with a demo online shop: 12 services, a history of changes, and two incidents in progress. It stops if the database already has data. `npm run seed -- --reset` **deletes everything in that database** and starts again.

No API keys are needed. To change the port or the database address, copy `server/.env.example` to `server/.env` and edit it.

| Command             | What it does                                  |
| ------------------- | --------------------------------------------- |
| `npm run dev`       | Runs the API and the frontend, with reloading |
| `npm test`          | Runs all tests                                |
| `npm run lint`      | Checks code rules and formatting              |
| `npm run typecheck` | Checks types                                  |
| `npm run build`     | Builds both parts into `dist` folders         |

The API tests download a MongoDB program the first time they run. They never touch your own database.

### Try it

1. Open the checkout incident and compare the suspects. Selecting one lights its path.
2. Press **Acknowledge**, then **This was the cause** on the first suspect, and resolve the incident.
3. Read the post-mortem draft it writes.
4. Press **Send test alert** twice with the same details. The second alert joins the first incident.

## Architecture

```mermaid
flowchart LR
    tools[Monitoring tools and pipelines] -->|alerts, changes| routes
    browser[React app] -->|/api| routes
    subgraph Express
        routes[Routes: check the input] --> operations[Operations: read and write]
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

There are 102 tests: 71 for the server and 31 for the client. The API tests send real HTTP requests to the app and use a real MongoDB in memory, so they cover validation, queries and indexes together. One of them sends several identical alerts at the same moment and checks that only one incident opens. The client tests run the real pages and replace only the network.

GitHub Actions is set up to run linting, type checks, tests and builds on every push to `main`.

## Known limitations

- **There is no sign-in.** Anyone who can reach the API can use it, and names are typed in by hand. Do not put it on the public internet as it is.
- **The scoring weights are a starting judgement, not learned from data.** The demo's "first suspect was right" figure comes from made-up incidents, so it shows how the measure works, not how accurate the ranking is.
- **It only knows about changes that are reported to it.** It does not read logs or metrics, and a cause that is not a change, such as a traffic spike, will not appear.
- **An alert that returns after its incident is resolved opens a new incident.** The two are not linked.
- **Alerts with different titles open separate incidents**, even if they have the same cause.
- **Lists show the newest 100 entries.** There are no further pages yet.
- **Incidents refresh every 10 seconds, not instantly.** The list of suspects refreshes only when you come back to the page or change something, so a change reported late may not show up straight away.
- **There is no hosted version.** `npm run build` produces the files, but serving them together needs a web server that passes `/api` to Express.

## AI development experience

### Claude Code

The first version of this project was built with Claude Code, including the code, the tests, the interface and most of this document. The work went in this order: pick the problem, write the ranking rules as tested functions, add the API, then build the interface and check it in a real browser.

Checking the result found problems that reading the code had not:

- A test meant to prove that two alerts arriving together open only one incident still passed with the protection removed. It was replaced with tests that fail without it.
- After acknowledging an incident, your name was not remembered for the next form. A test that delays the server's reply reproduced it.
- `npm install` left out files needed on other operating systems, because of a version overlap between two tools. Pinning one version fixed it.

### Code0

<!--
  TO DO BEFORE SUBMITTING: this section is not filled in, because it must describe work you did
  yourself. Replace everything below, including this comment. Keep 3 to 5 activities.
-->

> **Not filled in yet.** This section will describe 3 to 5 tasks done with the Code0 extension.

| #   | Task | How Code0 helped | What I checked myself | Outcome |
| --- | ---- | ---------------- | --------------------- | ------- |
| 1   |      |                  |                       |         |
| 2   |      |                  |                       |         |
| 3   |      |                  |                       |         |

## Licence

[MIT](LICENSE)
