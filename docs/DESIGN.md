# Design notes

Why FaultRoot works the way it does, and what each choice costs.

## The problem

Many outages follow a change such as a deploy, a migration or a new setting. Often the change was not made to the failing service but to something it relies on, so finding it means asking several teams what they did today. FaultRoot keeps the service map and the change history in one place and suggests where to look first.

It only suggests. A person decides which change was the cause, and the app never marks one as confirmed by itself.

## Finding what could be responsible

`server/src/domain/graph.ts` walks the service map breadth-first from the failing service. Going down gives the services that could have caused the problem. Going up gives the services affected by it.

Breadth-first reaches each service by its shortest route first, so the distance is right without comparing routes afterwards. Services already visited are skipped, so a map with a loop in it still finishes.

The whole map is loaded into memory for each investigation. That is quick for hundreds of services. With many thousands, MongoDB's `$graphLookup` or a cached map would be worth testing.

## Ranking

`server/src/domain/suspects.ts` adds three numbers: timing, closeness and kind of change.

They are added because multiplying would let one weak part hide a strong one. A migration nine minutes ago should still rank high when it is two steps away. Each part is rounded before it is added, so the numbers on screen always add up to the total beside them.

There is no machine learning. There is no data to learn from yet, and someone fixing an outage needs to see why a change is ranked first. The weights are judgements, kept together in `settings.ts`. When an incident is resolved, the app saves where the confirmed cause had been ranked, so the weights can be checked against real incidents later.

## Showing what is not known

A service with no recent changes could mean that nothing changed, or that nobody reported it. Showing both as "nothing changed" would clear a service that was never checked, so `coverage.ts` keeps them apart:

| Status      | Meaning                                                    |
| ----------- | ---------------------------------------------------------- |
| Changed     | It changed in the 24 hours before the incident             |
| No changes  | It had reported changes before, and there were none lately |
| No history  | It had never reported a change, so it cannot be ruled out  |
| Not checked | It is more than three steps away                           |

"No changes" is still an assumption. A service that reported once and then stopped would be shown this way.

## One incident per problem

A failing service can send the same alert every minute. Two alerts are the same if they have the same service and title, ignoring capitals and extra spaces. If an incident for that alert is active, the new alert is added to it.

Two alerts can arrive at the same moment, and both can find nothing to join. A check in code cannot prevent that, so the database does, with a unique index that covers only active incidents (`models/incident.ts`). One insert succeeds. The other fails, tries again and joins the first. Resolved incidents are outside the index, so the same problem can open a new incident later.

### The gap that Code0 found

All of this depends on the index existing. At first the server started without waiting for it, and nothing was shown if it failed to build. Code0 noticed this while tracing the alert route, then wrote the fix in `server/src/database.ts`. The server now builds every index before it accepts requests, and stops with the reason if it cannot. The cost is a slightly slower start. The [README](../README.md#how-i-used-code0) has the full story, with screenshots.

### Two people at once

Acknowledging and resolving use the same idea. One database operation checks the status and changes it, so two people cannot both resolve an incident.

## Live data

`live.ts` runs two jobs while the server is up. One reads commits from GitHub every 10 minutes, and the other visits each service's address every minute. Each job waits for its last run to end, so a slow run never overlaps the next.

**Commits.** A GitHub webhook would bring commits at once, but it needs a public address and a secret for every repository. Asking GitHub works on a laptop with no setup. The cost is a delay of up to 10 minutes, so the newest commits are also fetched when a health check fails. A unique index on the service and the commit's address stops the same commit from being saved twice.

**Health checks.** A check must fail twice, 5 seconds apart, before it counts, because one lost request is not an outage. It then becomes an ordinary alert and goes through the same code as alerts from outside, so an hour of failures is still one incident. When the service answers again, a note is added but the incident stays open. The service may fail again, and only a person can say what the cause was.

FaultRoot does not check itself, since it could not report its own failure. Visitors to the public demo cannot link repositories or addresses, or they could make the server contact anything they like.

## Keeping the record accurate

When an incident is resolved, the cause, the route it took and the affected services are copied into it. If someone edits the service map next month, the post-mortem still says what was true at the time. The cost is some repeated data. For the same reason, a service with changes or incidents cannot be deleted.

## Validation and errors

Zod checks every request before anything else runs. Requests with unexpected query parameters are refused, which also stops attempts to pass in database operators such as `service[$ne]`.

| Status | Used when                                                              |
| ------ | ---------------------------------------------------------------------- |
| 400    | The request is badly formed                                            |
| 404    | The thing asked for does not exist                                     |
| 409    | It clashes with the current state, such as resolving an incident twice |
| 422    | It is well formed but refers to something that cannot be used          |
| 429    | One visitor made too many changes in a minute (public demo only)       |

The rules are written once, on the server. The frontend shows each message next to the field it is about.

## Interface

The tree shows the same facts the ranking uses. Depth is distance, and the lit path is the route from the likely cause to the failure. The incident page can rewind this tree through the day before, and the Services page uses it to show what a failure would reach.

The time scale under the tree gives more room to the last hours, because that is where likely causes are. A change sits as high on its curve as the points it earned for timing. The cost is that the timing rule is written twice, on the server and in `dayScale.ts`, and both must change together.

The service map works out its answers in the browser from the list the page already has, so choosing a service needs no request.

For accessibility, every status has a word next to its colour. The small marks on both charts are shortcuts for the mouse, and the lists beside them give keyboards and screen readers the same information. Glass panels turn solid in browsers or settings that do not allow transparency. Animations only move and fade things, which keeps them smooth, and they are off for people who ask for less motion.

## Running it online

One Express server answers the API and serves the built frontend. There is one address and one thing to deploy, and no cross-site requests. The cost is that both parts restart together, which is fine at this size.

The public demo loads its data again on every start, because it only makes sense when the incidents look recent. Anything visitors add is lost.

Only writes are limited, to 30 a minute for each visitor, since the page itself reads every 10 seconds. The first version found the visitor's address by counting the proxies in front of the app. On the live site, that counted one computer as several visitors, because Render's servers change from request to request. The address now comes from `CF-Connecting-IP`, a header set by Cloudflare, which sits in front of Render. The header's name is a setting, and it is empty by default, because without such a proxy visitors could write the header themselves.

The script that sets the theme is a separate file, so the security rules can refuse every script written inside a page.

## A note on `tsx`

`tsx` is held at 4.20 in `server/package.json`. Newer versions share an `esbuild` version range with Vite, and npm 11.5 then leaves other operating systems' `esbuild` files out of the lockfile, which breaks installation there.
