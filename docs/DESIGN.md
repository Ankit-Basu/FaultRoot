# Design notes

Why FaultRoot works the way it does, and what each choice costs.

## The problem

Many outages follow a change: a deploy, a migration, a setting. The change is often not on the service that is failing, but on something it relies on. Finding it means asking several teams what they did today. FaultRoot keeps the service map and the change history in one place, so it can suggest where to look first.

It suggests a cause and shows the evidence. A person confirms it. The app never marks a cause as confirmed by itself.

## Finding what could be responsible

`server/src/domain/graph.ts` walks the service map breadth-first, starting at the failing service. Walking down gives the services that could have caused the problem. Walking up gives the services affected by it.

- **Breadth-first** means a service is first reached by its shortest route, so its distance is right without comparing routes afterwards.
- **Services already visited are skipped**, so a map with a loop in it still finishes.
- **The map is loaded into memory** for each investigation. That is simple and quick for hundreds of services. With many thousands, MongoDB's `$graphLookup` or a cached map would be worth testing.

## Ranking

`server/src/domain/suspects.ts` adds three numbers: timing, closeness and kind of change.

- **Adding, not multiplying**, so one weak part cannot hide a strong one. A migration nine minutes ago, two steps away, should still rank high.
- **Each part is rounded before it is added**, so the parts on screen always add up to the total on screen.
- **No machine learning.** There is no data to learn from yet, and a person under pressure needs to see why something is ranked first.
- **The weights are judgements**, all kept in `settings.ts`. The app saves where the confirmed cause had been ranked, so the weights can be checked against real incidents later.

## Saying what is not known

A service with no recent changes could mean two things: nothing changed, or nobody reported it. Treating both as "nothing changed" would clear a service that was never checked. `coverage.ts` keeps them apart:

| Status      | Meaning                                                    |
| ----------- | ---------------------------------------------------------- |
| Changed     | It changed in the 24 hours before the incident             |
| No changes  | It had reported changes before, and there were none lately |
| No history  | It had never reported a change, so it cannot be ruled out  |
| Not checked | It is more than three steps away                           |

"No changes" is still an assumption: a service that reported once and then stopped would be shown this way.

## One incident per problem

A failing service can send the same alert every minute. An alert's identity is its service and its title, ignoring capitals and extra spaces. If an incident with that identity is active, the alert adds to it.

Two alerts can arrive at the same moment, and both can find nothing to join. Checking first in code cannot prevent this. The database does, with a unique index that covers only active incidents (`models/incident.ts`). One insert wins, and the other fails, tries again and joins it. Because resolved incidents are outside the index, the same problem can open a new incident later.

This only works if the index exists, so the server builds every index before it accepts requests (`database.ts`). If one cannot be built, it stops and says why, instead of running without the protection.

Acknowledging and resolving use the same idea: one database operation checks the status and changes it, so two people cannot both resolve an incident.

## Live data

`live.ts` runs two jobs while the server is up. One reads commits from GitHub every 10 minutes, and the other visits each service's address every minute. A job starts again only after it has ended, so a slow run never overlaps the next.

- **Asking GitHub, not being told by it.** A webhook would bring commits at once, but it needs a public address and a secret for every repository. Asking works on a laptop and needs no setup. The cost is a delay of up to 10 minutes, so the newest commits are also fetched at the moment a health check fails.
- **A commit is stored once**, however many imports overlap. A unique index on the service and the commit's address refuses the second copy, as it does for incidents.
- **A failure must happen twice, 5 seconds apart**, before anyone is told. One lost request is not an outage.
- **A failing check is an ordinary alert.** It goes through the same code as alerts from outside, so an hour of failures is still one incident.
- **Recovery adds a note and does not resolve the incident.** A service that answers again may fail again, and only a person can say what the cause was.
- **Visitors to the public demo cannot link anything.** Otherwise they could make the server contact any address they like.
- **FaultRoot does not check itself.** If it is down, it cannot say so.

## Keeping the record accurate

When an incident is resolved, the cause, the route it took and the affected services are copied into the incident. If someone edits the service map next month, the post-mortem still says what was true at the time. The cost is some repeated data.

For the same reason, a service with changes or incidents cannot be deleted.

## Validation and errors

Every request is checked with Zod before anything else runs. Addresses with unexpected query parameters are refused, which also stops attempts to pass database operators such as `service[$ne]`.

| Status | Used when                                                              |
| ------ | ---------------------------------------------------------------------- |
| 400    | The request is badly formed                                            |
| 404    | The thing asked for does not exist                                     |
| 409    | It clashes with the current state, such as resolving an incident twice |
| 422    | It is well formed but refers to something that cannot be used          |
| 429    | One visitor made too many changes in a minute (public demo only)       |

The frontend shows each message next to the field it is about, so the rules live in one place, on the server.

## Interface

The page draws the ranking's own evidence: distance is depth, and the lit root is the route from the likely cause to the failure. Animation is used where it explains something. The tree grows outward from the failure, light travels along the route, and the failing service pulses only until someone acknowledges it.

The same picture is used on three pages, so it only has to be learned once. On an incident, the tree can be rewound through the day before. On the Services page, it shows what a failure would reach. On the Changes page, incidents grow above the ground and changes lie below it.

- **The rewind gives more room to the last hours**, because that is where likely causes are. Its curve is the timing score itself, so a change sits as high as the points it earned. The cost is that the timing rule is written twice, on the server and in `dayScale.ts`, and both must change together.
- **The service map works out its answers in the browser**, from the list the page already has, so choosing a service is instant.
- **The small marks on both charts are shortcuts for the mouse.** Keyboards and screen readers get the same information from the lists beside them.
- **Status is never shown by colour alone.** Every colour has a word next to it.
- **Glass panels appear only over the scene**, with solid colours for browsers or settings that do not allow transparency.
- **Animations move and fade things** instead of resizing them, which keeps them smooth.

## Running it online

One Express server answers the API and serves the built frontend, so there is one address, one thing to deploy, and no cross-site requests. The cost is that both parts restart together, which is fine at this size.

- **The public demo reloads its data on every start.** The demo is only interesting when an incident looks recent, and a free server restarts often because it sleeps when idle. Visitors' additions are lost.
- **Only writes are limited**, to 30 a minute for each visitor. Reading is what the page does by itself every 10 seconds.
- **The visitor's address comes from a header named in a setting.** The first version counted the proxies in front of the app instead. On the live site, requests from one computer were counted as several visitors, because Render passes them through servers that change from request to request. Render sits behind Cloudflare, which puts the visitor's own address in `CF-Connecting-IP`. The setting is empty by default, because without such a proxy visitors could write that header themselves.
- **The theme script is a separate file**, so the security rules can refuse every script written inside a page.

## A note on `tsx`

`tsx` is held at 4.20 in `server/package.json`. Newer versions share an `esbuild` version range with Vite, and npm 11.5 then leaves other operating systems' `esbuild` files out of the lockfile, which breaks installation there.
