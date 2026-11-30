---
title: Deployments and Zero-Downtime Migrations
description: Deploy versus release, rolling, blue-green, canary and shadow deployments, feature flags and dark launches, the golden rule of migrations, expand and contract, dual write and backfill, and a database migration playbook.
sidebar:
  order: 2
---

:::note[Key points]
- **Deploy ≠ release.** Deploying puts code on servers; releasing turns behaviour on for users. Separate them with feature flags so undoing a bug takes seconds, not a pipeline run.
- **Rolling** (a few servers at a time), **blue-green** (two full environments, flip traffic), **canary** (small share of real traffic, grow it), **dark launch / shadow** (run new path on real traffic, discard result). Optimise for fast recovery (MTTR) as well as fewer failures (MTBF).
- **Golden rule:** during a rolling deploy and after a rollback, old and new code run together against one database. **Every change must work with both versions** for as long as both might run.
- **Expand and contract:** add the new thing (purely additive), migrate writes, data and reads onto it in small flag-guarded steps, then remove the old thing.
- **Dual write first, then backfill.** The backfill must be idempotent (derive new from old, guard each write with a marker), batched by key range with a saved cursor, and throttled on replica lag.
- **Compare before moving reads:** a comparison job (skip recently changed rows), an empty exception list, then dark launch, then percentage rollout.
- **The point of no return is stopping writes to the old structure**, not the drop. Soak through a full business cycle first. Add NOT NULL only after a clean comparison. Agree the drop with owners of dashboards and exports.
- One flag per step; every flag gets an owner and a removal date.
:::

## 1. Deploying vs releasing

| Event | What it does | How to undo |
| --- | --- | --- |
| Deploy | Puts a new build on production servers | Another deploy (rollback through the pipeline, often 10 to 30 minutes) |
| Release | Turns the new behaviour on for users | If behind a flag: flip it off, seconds |

:::caution
When both happen in one step, every bug lasts at least one pipeline run, and a rollback removes every change in the deploy including the ones that work.
:::

With a **feature flag** you deploy with the flag off (nothing changes for users), then release by turning it on.

> Building Microservices frames this as optimising **mean time to repair** (MTTR) as well as **mean time between failures** (MTBF): tests cannot catch everything, so invest in fast rollback and good monitoring too.

Run **smoke tests** automatically against each fresh deploy before it takes traffic.

<iframe class="viz" src="/notes/viz/deployments-and-zero-downtime-migrations/release-vs-deploy-steps.html" title="Deploying is not releasing" loading="lazy"></iframe>

## 2. Deployment strategies

| Strategy | How it works | Rollback | Cost and caveats |
| --- | --- | --- | --- |
| Recreate | Stop all old, start all new | Redeploy old | Downtime; only for internal tools |
| Rolling | Replace servers a few at a time behind the load balancer | Roll forward or back the same way | No extra capacity, but **old and new run together** for the whole deploy, so changes must be compatible |
| Blue-green | Deploy v2 to an idle twin environment, smoke test it, switch the load balancer (or DNS) over; keep blue for fast fallback | Switch traffic back, seconds | Double capacity during the switch; the shared database still sees both versions |
| Canary | Send a small share of real traffic (1, 5, 25%) to v2, compare error rate, latency and business metrics to baseline, then grow | Route the share back | Versions coexist longer; needs percentage routing and good metrics |
| Shadow / dark launch | Copy live requests to v2, discard its answers, compare | Stop the copy | Doubles load on that path; v2 must have no side effects |
| Feature flag | Code shipped dark; behaviour toggled at runtime per user or percentage | Flip the flag | Flag debt (section 3) |

<iframe class="viz" src="/notes/viz/deployments-and-zero-downtime-migrations/deployment-strategies-steps.html" title="Rolling, blue-green, canary and shadow" loading="lazy"></iframe>

- Netflix runs canaries against a **baseline cluster** of the current version for hours and scores both before a full roll-out.
- Blue-green and canary need routing you can change (load balancer config, DNS with low TTL, service mesh).
- Mechanics that make any rollout invisible: **readiness/health checks** before a server takes traffic, and **connection draining** so in-flight requests finish before an old server stops. Load balancer details: [Load Balancers, Reverse Proxies and API Gateways](/notes/system-design/networking-and-apis/load-balancers-proxies-gateways/).
- **Client-side apps cannot be rolled back at all:** old versions stay installed for months, so APIs must stay compatible (see [API Design](/notes/system-design/networking-and-apis/api-design/), versioning).

## 3. Feature flags

> A flag is a setting the running code checks to choose a path. Its value lives in a flag service or config store; servers cache it and refresh every few seconds, so it changes without a build or deploy.

- **Server-side flags** take effect in seconds. A flag evaluated in a mobile app reaches each phone on its own schedule.
- **Percentage rollouts** pick users by a hash of user id so each user stays in the same group (same idea as strangler routing in [Decomposition and Strangler Fig](/notes/system-design/microservices/decomposition-and-strangler-fig/)).

:::tip[One flag per step]
One flag for a whole migration means undoing the new read also turns off dual writing, and the new table falls behind.
:::

:::caution[Flag debt]
Each on/off flag doubles the code paths (10 flags = 1,024). A stale flag's unused path is never tested, so the day someone flips it in an incident it may be broken. Every flag gets an **owner and a removal date**; removing flags is the last step of the migration, not optional clean-up.
:::

**Rollout stages for a new read path**

| Stage | Who sees the new result | Question it answers | Undo |
| --- | --- | --- | --- |
| Deployed, flag off | Nobody, new path does not run | Does the code start cleanly? | Roll back the deploy |
| Dark launch | Nobody, new path runs on all traffic | Is the answer correct on real inputs? | Flag off |
| Percentage rollout | 1% growing | Does it work for real users at real load? | Flag off |
| Fully released | Everyone | Ready to be the only path? | Flag off, **only while the old structure is still written** |

**Dark launch per request**

1. Read the old source and return it.
2. Also read the new source (short timeout, or after responding).
3. Compare; log order id and both values on mismatch.

:::note[Example]
A new read parsed postal codes as numbers, turning "02134" into "2134" for about 4 in 1,000 reads. The stored rows were correct, so the data comparison missed it; only real traffic through the new read code found it.
:::

<iframe class="viz" src="/notes/viz/deployments-and-zero-downtime-migrations/dark-launch-rollout-steps.html" title="Dark launch, then a percentage rollout" loading="lazy"></iframe>

## 4. The golden rule of migrations

> During a rolling deploy of 30 servers over 15 minutes, half run old code and half new, all against one database. Old servers read and write `orders.shipping_address`; new servers read and write the `addresses` table.

- Drop the old column first: every old server fails on every order.
- Ship code first: new servers look for a table that does not exist yet.
- Roll back: old code returns and needs the old column again.

:::note
**Golden rule: every change must work with both the old code and the new code, for as long as both might run.**
:::

<iframe class="viz" src="/notes/viz/deployments-and-zero-downtime-migrations/golden-rule-steps.html" title="Old and new code share one database" loading="lazy"></iframe>

DDIA's version: during rolling upgrades data needs **backward compatibility** (new code reads old data) and **forward compatibility** (old code reads new data, and should preserve fields it does not understand).

## 5. Expand and contract

Three phases, each step its own deploy or flag flip:

1. **Expand:** add the new structure beside the old. Remove nothing. Purely additive keeps today's code working and keeps rollback open.
2. **Migrate:** move writes, existing data and reads onto the new structure, one reversible step at a time.
3. **Contract:** remove the old structure once nothing depends on it.

**Worked example: orders move from a shipping\_address text column to an addresses table**

| # | Phase | Step | How to undo |
| --- | --- | --- | --- |
| 1 | Expand | Create addresses table; add nullable orders.address\_id | Drop the empty table and column |
| 2 | Migrate | Dual write: every new address goes to old column and new table (same DB, one transaction) | Flag off |
| 3 | Migrate | Backfill ~40M past orders, then run a comparison job | Stop the job |
| 4 | Migrate | Move reads (checkout, order pages, emails) to the new table, small share first | Flag back to old column |
| 5 | Contract | **Stop writing the old column** | **Point of no return:** old column goes stale |
| 6 | Contract | Add NOT NULL to address\_id | Drop the constraint |
| 7 | Contract | Drop the old column | Restore from backup |

<iframe class="viz" src="/notes/viz/deployments-and-zero-downtime-migrations/expand-contract-steps.html" title="Expand and contract, step by step" loading="lazy"></iframe>

- **Additive is not always fast:** adding an index or a default to a huge table can lock writes on some databases. Use online schema change tools or concurrent index builds; expand comes first for compatibility, not speed.

:::danger[Step 5 is the decision, not step 7]
Turning old writes back on does not repair orders written in between. Before it, keep writing both through at least one full business cycle so month-end billing and reports run once against the new table.
:::

- **NOT NULL waits for a clean comparison.** Adding it during expand fails on existing rows. After the backfill, only the comparison proves values are right, and until then null is the honest marker for "unknown".
- **Readers outside your deploy** (warehouse loads, finance exports, dashboards querying the table directly) must move before step 5. Agree the drop date with their owners.

**One shape, many changes**

| Change | Expand | Migrate | Contract |
| --- | --- | --- | --- |
| Database column | Add new column or table | Dual write, backfill, compare, move reads | Stop old writes, tighten, drop |
| API field | Return the new field beside the old | Clients move (months for mobile) | Remove when almost no requests need it |
| Event format | **Consumers first** learn the new format while still accepting the old | Producers switch to the new format | Drop old support after old messages expire from the broker |
| Whole system | Strangler facade in front | Move pieces one at a time | Switch off the monolith |

:::tip
Note the direction for events: **readers change before writers**.
:::

## 6. Dual write and backfill

Example: add customers.phone beside the as-typed phone column. 40M rows, ~300 writes/s.

- **Dual write:** application change so every write to the old column also writes the new one. Never reaches customers who do not update.
- **Backfill:** background job that converts existing rows. Copies each row once, so misses later changes.

:::note
**Dual write starts first, everywhere.** Then backfill.
:::

1. Deploy the dual write to **every writer**: main service, admin tools, scheduled jobs. A forgotten writer silently breaks the order.
2. Confirm no old code is still running.
3. Start the backfill; it now only covers rows that existed before.

<iframe class="viz" src="/notes/viz/deployments-and-zero-downtime-migrations/dual-write-backfill-steps.html" title="Why the dual write starts before the backfill" loading="lazy"></iframe>

**Make the backfill safe to rerun (idempotent)**

- **Derive the new value only from the old value.** A job that adds to a running total doubles it on a rerun.
- **Guard every write** so it skips rows already done; this also stops a late backfill write overwriting a newer dual write.
- Use cursor pagination rather than offset pagination so you know where to continue from if the backfill job ends suddenly.

:::caution
**Do not guard on null if null is a real value** (customers with no phone, or a customer who deletes theirs). The job never finishes and can write back a deleted number. Use a **marker column** (phone\_migrated = true) set by both the dual write and the backfill.
:::

**Batch by key range with a saved cursor**

```sql
-- one short transaction per batch
UPDATE customers
SET phone_e164 = to_e164(phone), phone_migrated = true
WHERE id > :cursor AND id <= :cursor + 1000
  AND phone_migrated = false;

UPDATE backfill_progress SET cursor = :cursor + 1000 WHERE job = 'phone_e164';
COMMIT;
-- then check replica lag before the next batch
```

- One giant UPDATE holds row locks until commit (users cannot save edits), and a failure near the end undoes everything.
- Small batches keep locks brief; a crash loses at most one batch and the restart resumes from the saved cursor.
- **Throttle on replication lag.** If replica lag passes a limit (e.g. 5 s), pause. If lag keeps climbing, **shrink the batch first** (replicas often apply a transaction as one unit, so a big batch delays everything behind it), then add pauses if the total rate is still too high. Example: 40,000 batches at 200 ms + 100 ms pause ≈ 3.3 hours. See [Leader-Based Replication](/notes/system-design/data-and-storage/leader-based-replication/).

<iframe class="viz" src="/notes/viz/deployments-and-zero-downtime-migrations/backfill-batches-steps.html" title="Backfill in batches with a saved cursor" loading="lazy"></iframe>

**What the dual write costs:** every write does more work, so write latency rises; callers with tight timeouts may start timing out under load. Watch latency from the moment it turns on.

:::caution
If the new copy lives in **another database**, no transaction covers both writes; retries do not fix it.
:::

Derive the second write from the first with an **outbox** or **change data capture** (read the database's own change log), and run a comparison job. See [Delivery Guarantees, Idempotency and the Outbox](/notes/system-design/messaging/delivery-guarantees-idempotency-and-the-outbox/).

## 7. The database migration playbook

Example: move a 20M-row subscriptions table (~300 writes/s) from a shared database into its own billing database, without downtime.

**Three things before step one**

1. A **comparison job** that counts rows that disagree.
2. A **flag for each step** that changes behaviour.
3. A **written note of which step cannot be undone.**

:::danger
Not on the list: a maintenance window. A plan built around one switches everything at once, so rollback must undo everything at once.
:::

| # | Step | How to undo |
| --- | --- | --- |
| 1 | Expand: create the table in the billing DB | Drop the empty table |
| 2 | Dual write (via outbox or CDC across databases) | Flag off |
| 3 | Backfill rows written before step 2, batched, guarded | Stop the job |
| 4 | Compare until zero mismatches and exception list resolved | Nothing to undo |
| 5 | Move reads: dark launch (read both, return old), then return new | Flag back |
| 6 | Soak: keep writing the old table for a full billing cycle | Nothing to undo |
| 7 | **Stop writing the old table** (drain the outbox first) | **Reverse migration**, written in advance |
| 8 | Contract: tighten constraints, then drop the old table after agreed retention | Restore from backup |

<iframe class="viz" src="/notes/viz/deployments-and-zero-downtime-migrations/migration-playbook-steps.html" title="The database migration playbook" loading="lazy"></iframe>

**The comparison job**

- Reads both copies repeatedly, so run it against **replicas**, not primaries. It only measures and records; repairs are a human decision.
- Replicas lag by different amounts, so a row changed seconds ago looks like a mismatch and then agrees. **Skip rows with updated\_at in the last few minutes** and check them on the next pass. Without the filter the job is noise, people learn to ignore it, and it stops being a gate.
- A mismatch that disappears is lag; one that stays is a real bug (e.g. a failed dual write).

**When the backfill stops**

- Restart from the cursor. If it stops at the **same row again**, the row is the problem (e.g. the old DB accepted a date of all zeros and the new one rejects it). Ask the data's owner what it should be; never invent a value.
- Better: record rows that cannot be copied in an **exception list** and continue, so one bad row costs one row, not the 16 million behind it.

:::note
**Gate for moving reads:** clean comparison *and* an exception list that is empty or fully explained.
:::

<iframe class="viz" src="/notes/viz/deployments-and-zero-downtime-migrations/comparison-exceptions-steps.html" title="The comparison job and the exception list" loading="lazy"></iframe>

**Point of no return and soak**

- Up to step 6, reads flip back instantly because the old table is still current. After step 7, going back means copying recent changes from new to old, a reverse migration.
- Soak at least one full business cycle (monthly renewals, month-end revenue report) while old writes are still the cheap way back. The cost is double write load on the shared DB; stopping early costs a reverse migration.

**Contract**

- NOT NULL on the new plan column waits until the comparison is clean and the owning team has decided each empty row. A guessed value looks exactly like real data.
- Drop the old table only after the warehouse, exports and dashboards have moved (before step 7) and the agreed retention period ends.

:::tip
In an interview, describe the migration as a series of **safe states**: at every step the system is correct and could stay there. Expect "what if we stop here?" at each step.
:::

## 8. Where it shows up in interviews

:::tip[Say it in the interview]
- **"Customers want several addresses. Ship it without downtime."** "Expand and contract. Add the addresses table and a nullable column. Write to both, backfill, compare, move reads behind a flag; each of those is quickly undone. Stopping writes to the old column is the one-way step, so I'd wait a full business cycle first, and drop the column only after the analytics team agrees."
- **"How do you change a large, busy table?"** "Dual write everywhere first, then a backfill of 1,000 ids at a time with a saved cursor, guarded by a marker so reruns are safe, pausing when replica lag passes a few seconds. I'd watch write latency while the dual write runs."
- **"Move this table to its own database without downtime."** Comparison job, a flag per step, the named point of no return; reads move only on a clean comparison and explained exceptions; soak a billing cycle; then stop old writes.
- **"How do you roll out the new read safely?"** Deploy dark, dark launch with a mismatch log, then 1% upward; each stage undone by a flag.
- **"How do you deploy without downtime?"** Rolling or blue-green behind a load balancer with health checks and connection draining, plus backward-compatible schema changes.
:::

- Follow-ups: "Why not one release?" (old and new code coexist during deploys and after rollback). "Which step can't you undo?" (stopping old writes, not the drop). "Why not roll back the deploy?" (pipeline time, removes every change).

:::danger[Common mistakes]
- Renaming or dropping in one step.
- NOT NULL during expand.
- Calling the drop the dangerous step.
- Forgetting external readers.
- Backfill before dual write.
- Null guards when null is real.
- Non-idempotent backfills.
- Comparing without a lag filter.
- Restarting a stuck backfill without asking why.
- Dark launching something with side effects.
- One flag for everything; never removing flags.
:::

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · What is the difference between deploying and releasing, and why separate them?</strong></summary>

**Answer:** Deploying puts code on servers; releasing turns behaviour on for users. With a feature flag you deploy dark and release by flipping it, so undoing a bug takes seconds instead of a pipeline run, and only that behaviour is removed rather than every change in the deploy.

</details>

<details><summary><strong>02 · Compare blue-green and canary.</strong></summary>

**Answer:** Blue-green deploys to an idle twin environment, smoke tests it and flips all traffic at once, keeping the old one for instant fallback; it needs double capacity briefly. Canary sends a small, growing share of real traffic to the new version and compares metrics to a baseline; versions coexist longer and it needs percentage routing.

</details>

<details><summary><strong>03 · What is MTTR vs MTBF, and what does Building Microservices argue?</strong></summary>

**Answer:** Mean time to repair vs mean time between failures. Tests cannot catch every bug, so effort spent on fast rollback, flags and monitoring (lower MTTR) is often worth more than ever more functional tests (higher MTBF).

</details>

<details><summary><strong>04 · Why can't you drop a column and ship the code that stops using it in the same release?</strong></summary>

**Answer:** During a rolling deploy old and new servers share the database. If the column goes first, old servers fail; if code goes first, new servers miss structures that don't exist yet. A rollback brings old code back too. Every change must work with both versions while both might run.

</details>

<details><summary><strong>05 · Name the three phases of expand and contract and the rule for the first.</strong></summary>

**Answer:** Expand (add the new structure, purely additive), migrate (move writes, data and reads in small reversible steps), contract (remove the old structure). Expand must remove nothing, so current code keeps working and rollback stays open.

</details>

<details><summary><strong>06 · Which step is the point of no return, and why is it not the drop?</strong></summary>

**Answer:** Stopping writes to the old structure. From then on it goes stale, and turning writes back on does not repair what was written in between. The drop only deletes something already stale.

</details>

<details><summary><strong>07 · Why soak for a full business cycle before stopping old writes?</strong></summary>

**Answer:** Rare code (month-end billing, monthly reports, renewals) has not yet run against the new structure. While the old structure is still written, a broken forgotten reader can be fixed by flipping reads back.

</details>

<details><summary><strong>08 · When do you add NOT NULL to the new column, and why not earlier?</strong></summary>

**Answer:** After the comparison is clean and owners have decided any empty rows. During expand existing rows have no value, so it fails. After the backfill, only the comparison proves values are correct; until then null honestly means unknown, and a guessed value would look like real data.

</details>

<details><summary><strong>09 · For an event format change, which side changes first?</strong></summary>

**Answer:** Consumers first: they learn the new format while still accepting the old. Then producers switch. Consumers drop old support only after old messages have expired from the broker.

</details>

<details><summary><strong>10 · Why must the dual write start before the backfill?</strong></summary>

**Answer:** If the backfill runs first, rows it has already passed can change (left stale) and new rows created after it read the max id are never filled. With the dual write on everywhere first, every change lands in both, so the backfill only has to cover pre-existing rows.

</details>

<details><summary><strong>11 · What two rules make a backfill idempotent?</strong></summary>

**Answer:** Derive the new value only from the old value (never accumulate), and guard each write so rows already done are skipped. The guard also prevents a late backfill write overwriting a newer dual write.

</details>

<details><summary><strong>12 · Why can a "WHERE new_col IS NULL" guard fail, and what replaces it?</strong></summary>

**Answer:** If null is also a real value (no phone, or a deleted phone), the job re-selects those rows forever and can write back a number the customer just deleted. Use a marker column such as phone\_migrated that both the dual write and backfill set.

</details>

<details><summary><strong>13 · Why batch by key range with a saved cursor instead of one big UPDATE?</strong></summary>

**Answer:** One huge transaction holds row locks until commit, blocking user edits, floods replicas, and loses all progress on failure. Small batches keep locks brief, limit loss to one batch, and resume from the cursor saved in the same transaction.

</details>

<details><summary><strong>14 · Replica lag climbs during a backfill. What do you change first?</strong></summary>

**Answer:** Shrink the batch size, because replicas often apply each transaction as one unit and long transactions delay everything behind them. If lag still climbs with small batches, the total rate is too high, so add pauses.

</details>

<details><summary><strong>15 · What does a dual write cost while it runs, and what changes when the copy is in another database?</strong></summary>

**Answer:** Higher write latency, which can trip callers' timeouts under load. Across two databases no transaction covers both writes, so a crash leaves them disagreeing; derive the second write from the first via an outbox or CDC, and run a comparison job.

</details>

<details><summary><strong>16 · What three things should exist before step one of a big migration?</strong></summary>

**Answer:** A comparison job, a flag for each behaviour-changing step, and a written statement of which step cannot be undone.

</details>

<details><summary><strong>17 · The comparison job reports mismatches that vanish a few seconds later. What is going on and how do you fix the job?</strong></summary>

**Answer:** The two replicas lag by different amounts, so recent changes look different briefly. Skip rows updated in the last few minutes and recheck them next pass. Mismatches that persist are real bugs.

</details>

<details><summary><strong>18 · A backfill stops at row 4,100,000, and again after a restart. What do you do?</strong></summary>

**Answer:** Stopping at the same row means the row breaks an assumption (e.g. a zero date the new DB rejects), not infrastructure. Ask the data's owner what it should be; do not invent a value. Better design: log uncopyable rows to an exception list and continue, and only move reads when the list is empty or explained.

</details>

<details><summary><strong>19 · How does a dark launch work, and what must the new path never do?</strong></summary>

**Answer:** Each request reads the old source and returns it, also reads the new source (short timeout or after responding), compares, and logs mismatches. The new path must have no side effects (emails, charges, writes users read), or the action happens twice.

</details>

<details><summary><strong>20 · Why give each migration step its own flag, and why do flags need removal dates?</strong></summary>

**Answer:** With one flag, undoing the new read also stops dual writing and the new table falls behind. Each flag doubles the code paths, and a stale flag's unused path rots untested until someone flips it in an incident; owners and removal dates keep the count down.

</details>

<details><summary><strong>21 · Who else must you check with before dropping an old table, and when must they move?</strong></summary>

**Answer:** Owners of anything that reads the table outside your deploy: the data warehouse load, finance exports, dashboards. They must move before you stop writing the old table, and the drop waits for an agreed retention period.

</details>

---

**Sources:** your course lessons (The Expand and Contract Pattern, Dual-Write and Backfill, Dark Launches and Feature Flags, The Database Migration Playbook); Building Microservices ch. 4 (expand and contract for APIs) and ch. 7 (separating deployment from release, smoke tests, blue/green, canary releasing, MTTR over MTBF); DDIA ch. 4 (rolling upgrades, backward and forward compatibility).
