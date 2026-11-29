---
title: "Decomposition and Strangler Fig"
description: When to split a monolith and when not to, how to find boundaries, what a split costs, and how to migrate piece by piece behind a routing facade.
sidebar:
  order: 1
---

:::note[Key points]
- **Do not split by default.** The burden of proof is on the split. Two triggers hold up: **several teams blocked on one release**, or **one part needs something the rest cannot share** (scaling, availability, compliance). "The code is too big" and "we want another language" have cheaper fixes.
- A network boundary is a different kind of work: **partial failure, latency, a deployment contract, and the loss of one transaction** across both sides. Splits are hard to reverse.
- Find boundaries along **bounded contexts / business capabilities** ("what does it do?" before "what data does it hold?"). Make them seams inside the monolith first (modular monolith).
- Two fake splits pay the cost without the benefit: **shared database** and **distributed monolith** (interfaces change in lockstep). Test: can this service change and deploy alone on most days?
- Never big-bang rewrite: the target moves, nothing ships until the end, and the switch is one huge risk. Use the **strangler fig**: a **facade** routes each request to old or new, and pieces move one at a time.
- The facade must **change routing without a deploy**. Rollback is one config change.
- Per piece: facade pass-through, **shadow** traffic and compare, **canary** 1 → 10 → 50 → 100%, then **delete the old code**.
- First piece: clear boundary, modest complexity, real value. Reads before writes. Core (checkout) late.
- **Data moves last** and is the hardest part. Split schema before code; replace foreign keys with API calls; replace the lost transaction with an **outbox** plus **reconciliation**.
:::

Background on monoliths, layers and modular monoliths: Architectural Styles: Monoliths, Layers, Tiers and Serverless.

## 1. Legacy systems

> A legacy system is old software the business still depends on. It is often on unfashionable technology, and it still does work that matters. That combination is what makes it hard to remove.

| Why it is hard to work on | Why it is hard to replace |
| --- | --- |
| Technical debt: years of patches make changes risky | It runs critical work: an outage stops the business |
| Old technology: few engineers, little vendor support | Data migration can lose or corrupt data |
| Poor integration: data stays isolated | Staff have to relearn a new system |
| Limited scale: built for yesterday's load | Matching what it already does reliably is expensive |
| Expensive upkeep: every change is slow | **Nobody knows all of it:** undocumented behaviour users depend on |
| Security gaps: written before current practice, maybe unpatched | |

:::caution[What ends most rewrites]
The estimate comes from the documentation, then behaviour turns up that exists only in the code.
:::

## 2. When to split, and when not to

**Monolith:** built and deployed as one unit. **Service:** deployed on its own, owns its own data, talks over the network.

> **The burden of proof is on the split.** Keep evolving the existing system until someone names a **constraint** (a hard requirement such as a release deadline or an audit rule, not a preference) the current system cannot meet.

<iframe class="viz" src="/notes/viz/decomposition-and-strangler-fig/split-decision-diagram.html" title="Should this become its own service?" loading="lazy"></iframe>

**Trigger 1: teams waiting on one release (organisational).** With a weekly release train and five teams: fixes wait days for the train, one team's bug stops everyone's release, a rollback reverts everyone's changes, and teams need different speeds (a partner wants payment fixes within a day). Independent deployment removes the need to agree on timing.

**Trigger 2: needs the rest cannot share (technical).**

| Need | Example | Try first | Split when |
| --- | --- | --- | --- |
| Scaling | Route planner needs large-memory machines; load triples at dinner | Run a separate pool of monolith copies that only serve route planning | The pool is not enough |
| Availability | A memory leak in reports must not take ordering down | Run reports on separate servers | Isolation still not enough |
| Compliance | Card data puts every connected system in PCI scope | (None really) | A separate payment service and database shrinks the audit scope |

**Reasons that sound like triggers**

| Request | The real problem | Cheaper fix |
| --- | --- | --- |
| "The codebase is too big to understand" | Modularity | Module boundaries the build enforces |
| "Tests take 50 minutes" | Build and test | Parallel tests, test only changed modules |
| "We want to write it in another language" | Preference | Keep one language unless a requirement forces it; a second stack is a permanent cost |

:::tip[Ask "why?" twice]
"We need a payment service." Why? "We need to ship daily and the train is weekly." Why does that matter? "Our partner requires fixes within a day." That holds. "Cleaner code" does not, because a network does not make code clean.
:::

Building Microservices gives the same drivers for choosing which seam to pull: **pace of change** (a lot of upcoming work in one area), **team structure** (one team owns it), **security** (sensitive data gets extra protection), **technology** (a genuinely different implementation to try), and pull the seam that is **least tangled** with the rest.

## 3. Finding the boundaries

- A **seam** (Michael Feathers) is a part of the code that can be changed in isolation. We want seams that can become **service boundaries**.
- **Bounded contexts** make the best seams: cohesive inside, loosely coupled to the rest. Example contexts in an online shop: Catalog, Finance, Warehouse, Recommendation.
- Model **business capabilities**, not shared data. Ask "what does this context do?" then "what data does it need?". Starting from data produces thin CRUD services that everyone calls for everything.
- **Nested contexts:** Warehouse may hide fulfilment, inventory and goods-receiving. Start coarse, subdivide only when there is a benefit. Splitting too early in an unfamiliar domain is expensive; it is easier to decompose an existing system than to guess boundaries up front.
- **Make the seams real inside the monolith first:** move code into one package or module per context, then check package dependencies against how the real organisation works (if Warehouse depends on Finance code and the business does not, investigate). This is the **modular monolith**, and it may be all you need.

## 4. What a split costs

| Cost | What happens |
| --- | --- |
| Partial failure | A call can fail, time out, or succeed without the caller knowing |
| Latency | Every call crosses the network; chatty interfaces get slow |
| Deployment contract | Sides deploy separately, so the interface must stay compatible across versions (see API Design, versioning) |
| Lost transaction | Order and payment were one transaction; now two writes in two databases that can disagree (the **dual write** problem) |
| Lost constraints and joins | Foreign keys and SQL joins become API calls and application checks |
| Operations | More things to deploy, monitor, trace and secure |
| Hard to reverse | Merging code back is easy; merging two databases and re-pointing callers is not |

**Two splits that buy nothing**

| Shape | Picture | Verdict |
| --- | --- | --- |
| Shared database | Service A and Service B both use one schema | Not a real split |
| Distributed monolith | A and B each have their own data but talk over a lockstep interface | Not a real split |
| Real split | A calls B through a stable, versioned API; each has its own data | The goal |

- **Shared database:** deployed separately but a schema change still needs both released together.
- **Distributed monolith:** own data, but a new field on an order means changing ordering, payments and dispatch together. It has all the network costs and cannot deploy one part alone, so it is worse than either a monolith or real services.

:::note[The one-line test]
Can this service be changed and deployed alone, on most days, without asking another team?
:::

## 5. Big rewrite vs strangler fig

A rewrite builds a new system beside the old one and switches over at the end. Its problems come from the shape of the plan, not the team's skill:

1. **The target moves.** The business keeps adding features to the old system for 18 months; the rewrite must copy each one.
2. **Nothing ships until the end.** Cancel after a year and you have a year of work and nothing in use.
3. **One huge switch.** Any difference hits every user on the same night.

> The **strangler fig pattern** replaces a system one piece at a time while both keep running, named after a fig that grows around a host tree and slowly replaces it.

- Each moved piece delivers value on its own, so if the programme stops halfway the moved pieces keep working.
- It usually takes longer in total, but every step is low risk.
- It removes the need to understand *all* of the old system before you start, not the need to understand each piece you move.

## 6. The facade

The **facade** (proxy, router, often a reverse proxy or Load Balancers, Reverse Proxies and API Gateways) sits in front of both systems. Every request passes through it; a routing table says which system answers. Clients keep one address and cannot tell which system replied.

<iframe class="viz" src="/notes/viz/decomposition-and-strangler-fig/strangler-facade-diagram.html" title="The strangler facade and its routing table" loading="lazy"></iframe>

**What it must do**

- Route by **path or operation**, by **percentage**, by **user segment**, by **feature flag**, or by **API version**.
- **Change routing without a deploy.** <mark>Rules live in configuration editable at runtime.</mark> If moving traffic back takes an hour of release, steps stop being low risk and teams stop taking them.
- Be **highly available** (more than one copy), because everything passes through it.
- **Stay thin.** No business rules or data reshaping, or it becomes a third system to migrate.

**Sticky percentage routing.** Random choice per request would bounce one customer between systems within a session. Hash `operation + ":" + customer_id` into a bucket 0 to 99 and send it to the new system if bucket < percentage. The same customer stays on one side until the percentage changes, and hashing the operation too keeps each operation's rollout independent. Use a well-distributed hash (MurmurHash) in production.

| Routing row | Meaning |
| --- | --- |
| No row | Never migrated; monolith answers (safe default) |
| getProduct = 100 | All traffic on the new service |
| getOrderHistory = 50 | Half the customers on the new service |
| placeOrder = 0 | Migrated, then withdrawn; rollback cost one number |

```py
class UserServiceRouter:
    def get_user_details(self, user_id):
        if self.use_new_service("getUserDetails", user_id):
            return new_user_service.get_user_details(user_id)
        return old_user_service.get_user_details(user_id)

    def use_new_service(self, operation, user_id):
        percent = routing_config.get(operation)          # read at runtime, not compiled in
        if percent is None:
            return False                                 # never migrated: stay on legacy
        return murmur(f"{operation}:{user_id}") % 100 < percent
```

**Calls inside the monolith.** Some pieces are called as functions, not over HTTP, so there is nothing to intercept. Move the switch into the code: callers use an interface, and a setting picks the old or new implementation behind it (**branch by abstraction**).

**Third-party and COTS systems.** Building Microservices applies the same idea to a CRM: put your own **facade services** in front of its concepts (a Project service exposing projects as REST), move integrations onto them, and later swap what sits behind each facade.

## 7. Choosing the first piece

The first extraction proves the facade, the tooling and the process, so choose it to succeed.

| Candidate | Boundary | Complexity | Value |
| --- | --- | --- | --- |
| Ticket delivery (build PDF, email it) | Clear: needs only a confirmed order | Modest | High: PDF builds slow the monolith in big sales |
| Checkout and seat holds | Tangled with prices, seats, payments | High | High, but highest cost of a mistake |
| Monthly sales reports | Clear | Low | Low: proves little |

Ticket delivery goes first; checkout goes late.

:::note[Reads before writes]
A wrong read is easy to spot and cannot damage stored data. Move writes last, one at a time, at a small percentage.
:::

## 8. Moving one piece

<iframe class="viz" src="/notes/viz/decomposition-and-strangler-fig/strangler-steps-diagram.html" title="Four steps of a strangler migration" loading="lazy"></iframe>

1. **Facade in front, all rules pointing at the monolith.** Nothing changes for users; proves the facade can carry real traffic.
2. **Shadow mode** (a dark launch). The facade sends a copy of live requests to the new service and discards its answer; the monolith still serves users. Compare outputs until they agree. The new service must have **no visible side effects**: build the PDF, do not send the email. Real inputs find behaviour that documentation-based tests miss.
3. **Move real traffic in small shares**, watching the same metrics on both systems. Any problem is one rule change back.
4. **Delete the old implementation** once the new one has carried everything for a while. Two live implementations drift, because fixes reach only one.

Then repeat with the next piece. Zero-downtime release techniques (blue-green, canary, feature flags) are in Deployments and Zero-Downtime Migrations.

<iframe class="viz" src="/notes/viz/decomposition-and-strangler-fig/facade-migration-steps.html" title="Strangler fig facade migration" loading="lazy"></iframe>

## 9. The data moves last

> Code is easy to move; data is hard.

Reading the monolith's tables for a while is fine, but stopping there leaves a shared-database split.

**Options while both systems write the same business data** (cheapest first)

| Option | How | Trade-off |
| --- | --- | --- |
| One shared database | Both use the same tables | Nothing to sync, but the new service inherits the old schema and stays coupled |
| One-way replication / CDC | Legacy stays source of truth; changes copied to the new store; new side reads only at first | Simple ownership; new side cannot write yet; replication lag |
| Event sync | Every write publishes an event; each side keeps its own store | Most work, most independence; needs idempotent consumers |

If the new model differs, records are transformed in flight (e.g. Kafka Connect streaming and transforming between databases).

**Finding seams in the database (Building Microservices)**

- **Split the repository layer** per bounded context so you can see which code touches which tables. Use a schema visualiser (SchemaSpy) to spot foreign keys that cross future boundaries.
- **Breaking a foreign key:** Finance's ledger joins Catalog's line items for report titles. Finance stops reading that table and calls a Catalog API instead. The report now makes two calls (check it is still fast enough) and the database constraint is gone, so the business must decide what happens when an order refers to a deleted catalog item.
- **Shared static data** (country codes): duplicate per service, move into code or config (usually best), or, rarely, a service of its own.
- **Shared mutable data** (a customer record both touch): make it a domain concept with one owning service that others call.
- **Shared tables** conflating two concepts (catalog entry and stock level in one line-item table): split into two tables, one per context.
- **Stage the break:** split the **schema** first while keeping one application, so you can revert or adjust without affecting consumers. Split the **code** into services only once the schema split works.

**Replacing the lost transaction.** Inside the monolith one transaction confirmed an order and recorded that tickets were issued. Across two databases that is a dual write that can disagree after a crash.

- **Outbox:** write the "order confirmed" event to an outbox table in the same transaction as the order; a relay publishes it to the new service. See Delivery Guarantees, Idempotency and the Outbox.
- **Reconciliation:** a periodic job compares both sides and repairs differences.
- Multi-step business flows across services become Sagas; data ownership rules are in Database per Service.

**Shared session state** (carts, sessions): either one shared store both read and write, or separate stores kept in sync (CRDTs can merge without conflicts).

## 10. Running the migration

- **Measure both systems with the same metrics** (latency, errors, business outcomes). You cannot claim the new path is as good without it.
- **Testing:** contract tests (new service does what callers expect), end-to-end tests across old and new together, load tests compared against the old numbers.
- **Plan the way back** before you need it: feature flags and routing rules, not redeploys.
- **Security:** each new service is new attack surface; keep gateway rate limits, service-to-service auth and vulnerability scanning.
- **Two systems cost money:** two infrastructures, two deploy pipelines, two places for bugs. The goal is always to switch the old one off.
- **Untangle first:** legacy code is often tightly coupled; expect refactoring before the first piece separates.
- **Organisation:** mix people who know the legacy system with people who know the new stack; keep a channel to operations and users (they notice first); write down what the first two or three pieces teach you, because the migration outlasts the people who started it.
- **Protect the new path from the old.** Building Microservices' war story: a strangler proxying to legacy ad systems went down at peak because one old downstream started responding slowly and tied up every worker. Timeouts, circuit breakers and bulkheads on calls to legacy are essential; see Timeouts, Retries, Circuit Breakers and Bulkheads.

## 11. Where it shows up in interviews

- **"Would you use microservices here?"** <mark>Usually: "Not yet. One deployable, split into modules that own their tables.</mark> I'm assuming one team and no special scaling or compliance needs. If we start storing card data, I'd move payments to its own service and database to shrink PCI scope. That loses the single transaction across order and payment, so I'd add an outbox and a nightly reconciliation job."
- **"How would you get from today's monolith to your design?"** "Not a rewrite. A routing layer in front, then one piece at a time, starting with ticket delivery because its boundary is clear and its PDF work slows checkout. Shadow first, then small traffic shares that one routing change can reverse. Its data moves last, with an outbox."
- Follow-ups: "Why not rebuild it properly?" (moving target, cancelled rewrite delivers nothing, one risky switch). "When would you split as the company grows?" (several teams blocked on one release). "What do you lose?" (the transaction, joins and foreign keys; add outbox and reconciliation).

:::danger[Common mistakes]
- Moving the core first.
- Routing that needs a deploy.
- Never deleting the old path.
- Stopping at a shared database.
- Splitting to fix modularity or slow builds.
- Treating a split as easy to undo.
:::

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · What are the two kinds of trigger that justify splitting a service out of a monolith?</strong></summary>

**Answer:** Several teams blocked on one shared release (organisational), or one part needs something the rest cannot share: scaling, availability isolation, or compliance scope (technical), after cheaper fixes like a separate pool of copies have failed.

</details>

<details>
<summary><strong>02 · A team says "the codebase is too big to understand, give us a service". What do you say?</strong></summary>

**Answer:** That is a modularity problem, not a deployment problem. Enforce module boundaries in the build inside the monolith. A network boundary does not make code easier to understand and adds partial failure, latency and a contract.

</details>

<details>
<summary><strong>03 · What four new problems does a network boundary bring?</strong></summary>

**Answer:** Partial failure (calls fail or time out ambiguously), latency, a deployment contract (interfaces must stay compatible across separate releases), and loss of the single transaction (plus joins and foreign keys) across both sides.

</details>

<details>
<summary><strong>04 · Why does compliance justify a split when "another language" does not?</strong></summary>

**Answer:** PCI scope covers every system that handles card data and anything connected to it. While payments is in the monolith, the whole app is in scope; a separate service with its own database shrinks the audited area. That is a checkable constraint the monolith cannot meet. A language choice is a preference with a permanent cost.

</details>

<details>
<summary><strong>05 · What is a distributed monolith, and why is it worse than a monolith?</strong></summary>

**Answer:** Services with their own data whose interfaces change in lockstep, so they must be released together. It pays all the network and operational costs but still cannot deploy one part alone.

</details>

<details>
<summary><strong>06 · What is the one-line test that a split has really happened?</strong></summary>

**Answer:** Can this service be changed and deployed alone, on most days, without asking another team?

</details>

<details>
<summary><strong>07 · What is a seam, and what makes a good one?</strong></summary>

**Answer:** A part of the code that can be changed in isolation. Bounded contexts make the best seams because they are cohesive inside and loosely coupled to the rest. Model business capabilities ("what does it do?") rather than shared data.

</details>

<details>
<summary><strong>08 · Give the three structural reasons big-bang rewrites fail.</strong></summary>

**Answer:** The target keeps moving while the old system gains features; nothing is delivered until the end, so cancellation leaves nothing; and the final switch moves all traffic at once, so any difference hits every user.

</details>

<details>
<summary><strong>09 · What does the strangler facade do, and what two abilities must it have?</strong></summary>

**Answer:** It sits in front of old and new systems and routes each request by a rule. It must route by path, percentage, segment or flag, and change those rules at runtime without a deploy so rollback takes seconds. It should stay thin and highly available.

</details>

<details>
<summary><strong>10 · Why hash the customer id for percentage routing instead of choosing randomly, and why include the operation in the hash?</strong></summary>

**Answer:** Random choice bounces a customer between systems within one session. Hashing gives a stable bucket so each customer stays on one side until the percentage changes. Including the operation makes each operation's rollout independent.

</details>

<details>
<summary><strong>11 · In a routing table, what is the difference between no row and a row set to 0?</strong></summary>

**Answer:** Both send traffic to the monolith. No row means never migrated; 0 means migrated and then withdrawn (a rollback).

</details>

<details>
<summary><strong>12 · How do you strangle a piece that the monolith calls as a function rather than over HTTP?</strong></summary>

**Answer:** Branch by abstraction: put an interface in front of the old implementation, add the new implementation behind the same interface, and let a runtime setting choose between them.

</details>

<details>
<summary><strong>13 · What makes a good first piece to extract, and why not checkout?</strong></summary>

**Answer:** A clear boundary, modest complexity and real value, so it proves the facade and process. Checkout is tangled with prices, seats and payments and has the highest cost of a mistake; a failed first extraction can end the whole programme.

</details>

<details>
<summary><strong>14 · Walk through the four steps for moving one piece.</strong></summary>

**Answer:** Facade in front with all rules to the monolith; shadow traffic to the new service and compare results with no side effects; move real traffic in small shares (1, 10, 50, 100%) with one-change rollback; delete the old code.

</details>

<details>
<summary><strong>15 · Why must a shadowed service have no side effects?</strong></summary>

**Answer:** The monolith is still serving the request. If the shadow also sent the email or charged the card, users would see the action twice.

</details>

<details>
<summary><strong>16 · Why should reads move before writes?</strong></summary>

**Answer:** A wrong read is easy to spot and cannot corrupt stored data. A wrong write can damage data that both systems depend on, so writes move last, one at a time, at small percentages.

</details>

<details>
<summary><strong>17 · Name three ways to keep data consistent while legacy and new both run, cheapest first.</strong></summary>

**Answer:** One shared database (simple, but inherits the schema and coupling); one-way replication or CDC from the legacy source of truth (new side reads only); event sync where each write publishes an event and each side keeps its own store (most work, most independence).

</details>

<details>
<summary><strong>18 · Finance's reports join Catalog's line-item table through a foreign key. How do you split them?</strong></summary>

**Answer:** Finance stops reading the table and calls a Catalog API for titles. The report makes two calls (check it is still fast enough) and the foreign key disappears, so the business decides what happens when an order refers to a deleted item, enforced in code or by clean-up jobs.

</details>

<details>
<summary><strong>19 · Building Microservices says to split the schema before the code. Why?</strong></summary>

**Answer:** Separate schemas inside one application let you discover the extra queries, in-memory joins and lost transactions while you can still revert cheaply and without affecting consumers. Split the code into services only once the data split works.

</details>

<details>
<summary><strong>20 · After payments moves to its own database, how do you keep orders and payments consistent?</strong></summary>

**Answer:** Write the event to an outbox table in the same local transaction and have a relay publish it (no dual write), make consumers idempotent, and run a reconciliation job that compares both sides and repairs differences.

</details>

<details>
<summary><strong>21 · A strangler proxy fronting legacy systems went down at peak because one old downstream got slow. What should have prevented it?</strong></summary>

**Answer:** Timeouts on every downstream call, circuit breakers to stop calling the failing system, and bulkheads (separate connection pools) so one slow dependency cannot exhaust all workers.

</details>

---

**Sources:** your microservices course lessons (The Strangler Fig Pattern, Strangler Pattern: A Detailed Example, Key Insights and Implications, When to Split and When Not To) and legacy-system notes; Building Microservices ch. 3 (bounded contexts, business capabilities), ch. 4 (strangler application, facade services over COTS), ch. 5 (seams, reasons to split, database refactoring, staging the break, transactional boundaries), ch. 11 (strangler war story).
