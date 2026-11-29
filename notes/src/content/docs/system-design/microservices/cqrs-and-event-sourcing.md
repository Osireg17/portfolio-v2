---
title: CQRS and Event Sourcing
description: Splitting reads from writes with CQRS, storing state as an append-only event log with event sourcing, and the consistency, concurrency and cost trade-offs of both.
sidebar:
  order: 7
---

:::note[Key points]
- **CQRS** (Command Query Responsibility Segregation) splits the system into a **command side** (writes: validate, enforce business rules, change state) and a **query side** (reads: return data, change nothing). Each side gets its own model, and often its own store, tuned for its job.
- Use it when reads and writes differ sharply in volume or shape (many browsers, few orders; complex dashboards over simple writes), or when you need several read shapes (search index, cache, reporting DB) from one source of truth.
- The query side is kept up to date by **projections** that apply events from the command side, so it is **eventually consistent**: a user can write and then read stale data. Fixes: show the submitted change client-side, read your own writes from the write model, or wait for a version.
- Only the command side can reject a write, so all invariants live there. Concurrent writes are handled with **optimistic locking** (version numbers).
- **Event sourcing** stores state as an append-only log of immutable **events** ("FundsDeposited £50") instead of the current value. Current state is derived by replaying events (with **snapshots** to skip ahead). Benefits: full audit trail, time travel, new read models built from history, easier debugging. Costs: event schema evolution forever, growing logs, hard deletes (GDPR), and you almost always need CQRS to query it.
- **Commands vs events:** a command may be rejected; once accepted it becomes an event, an immutable fact consumers cannot reject.
- Event sourcing fits where the **history itself has business value**: ledgers, payments, wallets, audit-heavy domains, order tracking, undo. It is pure cost for simple CRUD (a profile with a name and avatar), domains with frequent hard deletes, or teams unwilling to keep versioning discipline.
- CQRS does not require event sourcing, and both add real complexity. Use them for the parts of a system that need them, not everywhere.
:::

## 1. The problem with one CRUD model

In a monolith one database and one model serve both reads and writes. As the system grows the two jobs pull in different directions.

- **E-commerce:** thousands browse and search products (reads) while a few place orders and update inventory (writes). Reads want fast, denormalised, searchable data; writes want strict rules protecting stock counts. With one model you can only scale both together.
- **Banking:** deposits and withdrawals must be accurate, validated and auditable; balance checks must be instant. Optimising one tends to hurt the other.

<iframe class="viz" src="/notes/viz/cqrs-and-event-sourcing/one-model-problem-diagram.html" title="One model serving reads and writes" loading="lazy"></iframe>

## 2. CQRS: the idea

| Term | Meaning | Banking example |
| --- | --- | --- |
| Command | Intent to change state (create, update, delete). Returns only success or failure | Deposit £50 |
| Query | Returns data, changes nothing, no side effects | Get balance |
| Responsibility segregation | Commands and queries handled by separate code paths and models | Transaction service vs balance view |

> Bertrand Meyer's **command-query separation**: a method either changes state or returns data, not both. CQRS applies it to the whole architecture.

**Levels of separation** (you can stop at any level)

| Level | What is split | Gains | Costs |
| --- | --- | --- | --- |
| 1. Code | Separate command handlers and query handlers, one model, one database | Clearer code; queries can bypass domain logic | Little scaling benefit |
| 2. Models | Separate read models (views, denormalised tables) in the same database, updated in the same transaction | Read-optimised shapes, still strongly consistent | Write path does more work |
| 3. Stores | Read models in different stores (Elasticsearch, Redis, a reporting DB) updated asynchronously from events | Independent scaling and technology per side; many read shapes | Eventual consistency, projection infrastructure |

<iframe class="viz" src="/notes/viz/cqrs-and-event-sourcing/cqrs-overview-diagram.html" title="CQRS: separate command and query sides" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/cqrs-and-event-sourcing/cqrs-level1-diagram.html" title="CQRS level 1: one model, one database" loading="lazy"></iframe>

- Building Microservices frames level 3 as the benefits of read replicas without requiring the replica to use the same store as the writer.

> DDIA: the assumption that data must be written in the same form it is read is a fallacy. Once a write-optimised log feeds read-optimised views, normalisation vs denormalisation stops being an either-or. Twitter's home timelines are this: a heavily denormalised read model kept in sync by fan-out (see Fan-out: Push vs Pull).

## 3. Inside CQRS

<iframe class="viz" src="/notes/viz/cqrs-and-event-sourcing/cqrs-level2-diagram.html" title="CQRS level 2: separate models, one database" loading="lazy"></iframe>

**Path of a command** ("Update user address")

1. **Validate** the command on its own: required fields present, address well-formed. Reject early if not.
2. **Handle** it: load current state, apply rules that need it (is this user allowed to change this address?), check the version, write the change.
3. **Record an event**, e.g. UserAddressUpdated, and publish it (via a transactional outbox, or as the stored event itself with event sourcing; see Delivery Guarantees, Idempotency and the Outbox).

**Path of a query** ("Get user address"): check permissions, read the read model, return. No events, no state change.

**Synchronising the sides:** a **projection** consumes events and updates the read model. It runs separately, so the read model catches up shortly after the write rather than at the same instant.

**Building projections well**

- **Idempotent:** brokers redeliver, so store the last applied event position or event id per read model and skip duplicates.
- **Ordered per entity:** apply events for one order in sequence (partition the log by entity id).
- **Rebuildable:** if a projection has a bug or you need a new view, replay the log into a fresh read model, then switch reads over.
- **Shaped for the query:** one read model per screen or query pattern is fine; duplication is the point.

## 4. Consistency and the stale read

<iframe class="viz" src="/notes/viz/cqrs-and-event-sourcing/cqrs-level3-diagram.html" title="CQRS level 3: separate stores joined by an event bus" loading="lazy"></iframe>

:::caution
Between the command committing and the projection applying it, queries return old data. A user saves an address, the page reloads, and the old address is shown.
:::

<iframe class="viz" src="/notes/viz/cqrs-and-event-sourcing/stale-read-steps.html" title="The stale read and how to avoid it" loading="lazy"></iframe>

| Mitigation | How |
| --- | --- |
| Optimistic UI | The client shows the change it just submitted while the read model catches up |
| Read your own writes | For the user who just wrote, read that record from the write model for a short window |
| Version token | The command returns the new version; the query waits (briefly) until the read model has reached it |
| Synchronous projection | Update the view in the same transaction as the write (level 2); only possible if both live in one store |

Same family of problems as replication lag in Leader-Based Replication and models in Consistency, Failure Models and CAP.

## 5. Concurrency and transactions on the command side

- <mark>**Invariants live on the command side**, because only it can reject a write.</mark> One item left, two orders arrive together: the command side must accept one and reject the other.
- **Optimistic locking:** each record (or event stream) carries a version. The handler reads version 7, writes only if it is still 7; otherwise the write is rejected and the caller retries against the current state. See Transactions, Isolation and Concurrency Control.
- **Several commands as one unit:** a committed command cannot be rolled back. Reverse it with a **compensating command**; across services that is a Saga (see Sagas).

## 6. Event sourcing

> Store **what happened**, not just what is. Instead of a balance column of £120, the account is a stream of events: Opened, Deposited £100, Deposited £50, Withdrew £30. The balance is derived. A bank statement is event sourcing applied to money: the balance is the sum of the transactions.

**The problem: update in place destroys information**

An account starts at 0, receives 60, pays out 20. The database ran three statements but kept only `balance = 40`. Nothing failed, so the loss is easy to miss; a replica applies the same updates and holds no history either. Questions you can no longer answer:

- Why does this account show 40?
- Which accounts went below zero last month?
- What did the order look like before the support agent edited it?
- Can we replay a bug that depends on the order of changes?
- A customer says "I never made that change". There is nothing to check.

| Workaround | Strength | Weakness |
| --- | --- | --- |
| Audit log table (app inserts a row beside each update, same transaction) | Captures business intent | A second copy that drifts: a new code path or a batch job forgets the insert. It records what someone remembered, not what happened |
| Database triggers / temporal tables | Cannot be skipped by application code | Stores row images ("balance 60 → 40"), not intent ("20 withdrawn for order 123"); two different actions look identical |

:::tip
With event sourcing, recording the fact *is* saving the change, so no code path can skip it.
:::

<iframe class="viz" src="/notes/viz/cqrs-and-event-sourcing/cqrs-event-sourcing-diagram.html" title="CQRS with event sourcing" loading="lazy"></iframe>

**Anatomy of an event**

| Field | Bank example |
| --- | --- |
| Aggregate id: which entity | Account number |
| Sequence number: position in that entity's history | 1, 2, 3 |
| Event type: what happened, past tense | MoneyDeposited |
| Event data: the details | amount 60 |
| Metadata (kept beside, not mixed in) | Who caused it, when, correlation id |

**Replay:** load the aggregate's events ordered by sequence number, start from an empty object, apply each event in order. AccountOpened (0), MoneyDeposited 60, MoneyWithdrawn 20 gives 40. State is a computation; you can derive it again at any time.

**Naming and corrections**

- Events are **past tense** facts (MoneyDeposited, ItemAddedToCart). DepositMoney is a command, a request that can still be refused.
- <mark>A wrong fact is never edited.</mark> Append a **compensating event** that cancels its effect (a deposit of 60 that should have been 50 gets a correction of −10). History is corrected by adding to it, like an accountant's correcting ledger entry; the wrong entry stays visible.

**The unanswerable questions, answered:** why 40 (read the events); what the order looked like before the edit (replay and stop just before the edit event); the ordering bug (replay the same events in the same order, or copy production events into a test system); "I never made that change" (the event exists or it does not, with its type, data and position); accounts below zero last month (a projection, because replaying every account is too slow).

<iframe class="viz" src="/notes/viz/cqrs-and-event-sourcing/withdraw-flow-diagram.html" title="Handling a withdraw command with event sourcing" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/cqrs-and-event-sourcing/event-log-steps.html" title="Event log, projection, replay and snapshots" loading="lazy"></iframe>

**Commands vs events (DDIA)**

- A **command** arrives and may still fail (seat already taken, insufficient funds). Validation must happen **synchronously, before** the event is written.
- Once accepted it becomes an **event**: durable, immutable, a fact. A later cancellation is a new event; the fact that the reservation existed stays true.
- Consumers **cannot reject** an event; it is already in the log and others may have seen it. If validation must be asynchronous, split it into a tentative event and a later confirmation event.

**Event store mechanics**

| Concept | Detail |
| --- | --- |
| Stream per entity (aggregate) | All events for account-42 in order, each with a version number |
| Append-only | Updates and deletes are discouraged or forbidden |
| Optimistic concurrency | Append with "expected version 3"; if someone appended v4 first, the append fails and the command retries |
| Rebuild state | Load the stream and apply events in order with a **deterministic** function |
| Snapshots | Periodically store derived state at version N; load snapshot + events after N. Purely a performance optimisation |
| Storage | Purpose-built (EventStoreDB), a relational table (stream_id, version, type, payload) with a unique key on stream_id + version, or a log such as Kafka for distribution |
| Publishing | Events in the store are what consumers read, so there is no separate dual write and **no outbox table**: a publisher reads new events from the store and sends them to the broker |
| Interface | Write and load need only two operations: **append** events for one aggregate, **read** all events for one aggregate in order. Projections need a third: read events across all aggregates in write order |

**Optimistic vs pessimistic:** the expected-version check proceeds without locks and detects conflicts at write time; the loser reloads, replays and retries. Locking the aggregate first would cost more under load, so event stores prefer the check.

**Snapshots in numbers:** an account with 100,000 events needs 100,000 apply calls per load. Snapshot every 100 events and a load becomes one snapshot read plus at most 99 replays. Delete every snapshot and you can rebuild them all; if a snapshot and the events disagree, the events win. Load cost depends on the length of **one aggregate's** history, not system size: a ten-year bank account may hold tens of thousands of events, a one-hour cart ten. Long-lived aggregates need snapshots; short-lived ones often do not. Measure first and add them when real loads get slow (e.g. over ~50 ms).

**Evolving event schemas:** old events never change, so code reads old shapes forever. Add fields with defaults; version event types (MoneyWithdrawn, MoneyWithdrawnV2); **upcast** old shapes to the newest at read time so replay logic sees one shape and only the upcaster knows history. Plan for this from the first event.

**Event sourcing vs change data capture**

| | Change data capture | Event sourcing |
| --- | --- | --- |
| Application writes | Mutable rows, unaware of the log | Immutable domain events, explicitly |
| Log contents | Low-level row changes from the database's replication log | Business intent: StudentCancelledEnrolment |
| Compaction | Keep only the latest row value per key | Not possible; later events do not replace earlier ones |
| Use | Feed derived systems from an existing database | Model the domain as history |

**Benefits**

- **Audit trail for free:** every change, who and why. Natural for finance, ledgers, compliance.
- **Time travel:** state at any past moment; replay to reproduce a bug. Web Scalability for Startup Engineers describes a financial system with 150,000 connected clients that recovered from crashes by replaying the log, and debugged live issues by replaying a copy in development.
- **New read models from old history:** a new feature (offer the cancelled place to the next person on the waiting list) can be chained off existing events, and new projections can be built as if they had run from the start.
- **Simpler multi-object writes:** one user action is one self-contained event appended in one place, which is easy to make atomic. If log and state are partitioned the same way, a single-threaded consumer per partition needs no concurrency control.
- **Guards against bugs:** bad derived data can be fixed by correcting the code and replaying, because the raw facts were never overwritten.

**Costs**

| Cost | Detail | Mitigation |
| --- | --- | --- |
| Event schema evolution | Old events live forever; every reader must understand every version | Version events; **upcast** old versions to the new shape on read; additive changes only |
| Querying | "All accounts with balance over £1,000" is impossible against streams | CQRS read models (practically mandatory) |
| Growth | High-churn data produces huge logs | Snapshots; archive cold streams; do not event-source high-churn, low-value data |
| Deleting data | Immutability conflicts with GDPR erasure and legal deletion | Keep personal data out of events or encrypt per subject and delete the key (crypto-shredding); some stores support redaction |
| Ordering | Rebuilding state needs events in the same order | Order per stream; avoid needing a global order across streams |
| Learning curve | Unfamiliar to most teams; easy to over-apply | Use it only for parts of the domain where history is the point |
| Eventual consistency | Projections lag the log (usually under a second) | Same mitigations as CQRS; decisions that need the true current value read the aggregate, not a projection |
| Team cost | Engineers think in rows, not facts; debugging needs stream-reading and replay tooling; versioning discipline forever; new hires need time before touching the write side; reviews must catch events that record intent badly | Budget for tooling and training, not just servers. When the pattern fails, it usually fails for these reasons, not performance |

**Controlling the structural costs**

- **Archiving:** storage, backups and replication grow forever. Move closed aggregates (closed accounts, completed orders) to cheaper cold storage after a retention window (say two years). Archived events must stay readable for auditors and support; archiving changes where events live, never whether they exist.
- **Write side reads the truth:** a withdrawal must check the real balance, so validate against the replayed aggregate from the store, never a projection. The write side is always current; the read side is eventually current.
- **Crypto-erasure from day one:** encrypt personal fields with a per-person key and delete the key on an erasure request; events stay, the personal fields become meaningless bytes. Decide which fields are personal before the first event is written, because retrofitting encryption into an immutable history is very hard. If most records need frequent hard deletes, event sourcing is probably the wrong pattern.

<iframe class="viz" src="/notes/viz/cqrs-and-event-sourcing/event-store-overview-diagram.html" title="Command handler, event store, snapshots and projections" loading="lazy"></iframe>

## 7. CQRS and event sourcing together, or apart

| | CQRS only | Event sourcing only | Both |
| --- | --- | --- | --- |
| Write store | Normal current-state tables | Event store | Event store |
| Read models | Updated from outbox or CDC events | Rebuilt by replaying streams (hard to query) | Projections from the event store |
| Typical use | Read-heavy services with search or reporting views | Rare; queries become painful | Ledgers, order histories, audit-heavy domains |

> The usual pairing: event sourcing makes the event log the source of truth; CQRS projections make it queryable. Neither requires the other.

:::caution[Building Microservices' warning]
Experienced teams struggle to get these right.
:::

## 8. Issues and when not to use them

- **Complexity:** two models to build, run and keep in step; projection infrastructure; new concepts for the team.
- **Eventual consistency:** stale reads and their UX workarounds.
- **Asynchronicity:** errors surface far from their cause; you need correlation ids, projection lag metrics, and tooling to inspect and replay events.
- **Transactions:** compensating commands instead of rollbacks.
- **Do not use** for simple CRUD where reads and writes look alike, small apps, or teams new to the patterns. Apply to the bounded contexts that need them (orders and ledgers), not the whole system.

**Where event sourcing fits**

| Fits | Does not fit |
| --- | --- |
| Money movement: ledgers, wallets, payments, balances (a ledger is event sourcing by definition) | Simple CRUD with no history requirement (profile name and avatar) |
| Audit-heavy domains: the stream answers "who changed what, and when" | Data that must be hard-deleted on demand much of the time |
| History is the product: order tracking, document editing with undo (replay all but the last event), activity timelines | Teams unwilling to accept versioning, snapshot and read-model discipline |
| Debugging order-dependent bugs by replaying production events in test | |

**Example: payments ledger.** Every movement is an event (PaymentReceived, PayoutSent, FeeCharged); the event store is the only source of truth for money. A balance projection serves fast queries. Auditors read the raw stream and check it against bank records. Month-end reports are rebuilt from events: fix the report code and replay the month.

**Example: cart and orders.** The cart emits ItemAddedToCart, ItemRemovedFromCart, CheckoutStarted. An abandoned-cart projection lists carts with items but no CheckoutStarted within an hour, and a marketing service sends reminders from it. Support replays an order's events to settle "I never ordered three units". Other services consume the same events through a broker, published straight from the store.

:::tip[Say it in the interview]
The event store owns writes, projections own reads.
:::

## 9. Where it shows up in interviews

- **Read-heavy designs with different read shapes:** "Writes go to Postgres; an outbox publishes events; projections maintain a search index in Elasticsearch and a denormalised order-history table. Reads scale independently and are eventually consistent." (E-commerce search, news feed, dashboards.)
- **Money, ledgers, audit:** "The wallet is event-sourced: deposits and withdrawals are appended with an expected version, so concurrent withdrawals cannot overdraw; the balance view is a projection; we have a full audit trail." (iwoca-style lending, payments, banking.)
- **Feeds and timelines:** the precomputed timeline is a CQRS read model.
- Follow-ups: "User updates and sees old data?" (read-your-writes strategies). "Two withdrawals at once?" (optimistic concurrency on the stream). "Event schema changes?" (versioning and upcasting). "GDPR?" (crypto-shredding). "Why not just a read replica?" (replicas copy the same schema; CQRS lets the read side be a different shape and store).

:::danger[Common mistakes]
- Using CQRS or event sourcing for simple CRUD.
- Forgetting eventual consistency.
- Validating after the event is written.
- Non-idempotent projections.
- Storing personal data in immutable events.
- Thinking CQRS requires event sourcing.
:::

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · What is CQRS, and what problem does it solve?</strong></summary>

**Answer:** Splitting writes (commands) and reads (queries) into separate models and often separate stores. It solves the tension of one CRUD model serving workloads with very different volumes, shapes and rules, letting each side be optimised and scaled independently.

</details>

<details><summary><strong>02 · Define command and query precisely.</strong></summary>

**Answer:** A command expresses an intent to change state and returns only success or failure. A query returns data and has no side effects on state.

</details>

<details><summary><strong>03 · Name the three levels of CQRS separation.</strong></summary>

**Answer:** Separate code paths over one model and database; separate read models in the same database updated in the same transaction; separate read stores updated asynchronously from events.

</details>

<details><summary><strong>04 · Walk through the path of a command.</strong></summary>

**Answer:** Validate the command on its own (format, required fields); handle it by loading current state, applying rules that need that state and checking the version; write the change and record an event that projections use to update read models.

</details>

<details><summary><strong>05 · How does the query side stay up to date, and what must projections guarantee?</strong></summary>

**Answer:** Projections consume events from the command side and update read models. They must be idempotent (skip redelivered events), apply events for one entity in order, and be rebuildable by replaying the log.

</details>

<details><summary><strong>06 · A user updates their address and the next page shows the old one. Why, and name two fixes.</strong></summary>

**Answer:** The read model is updated asynchronously and has not caught up. Fixes: show the submitted change client-side, read the user's own recent writes from the write model, or return a version and wait until the read model reaches it.

</details>

<details><summary><strong>07 · Why must all business rules live on the command side?</strong></summary>

**Answer:** Only the command side can reject a write. The query side merely reflects accepted changes, and event consumers cannot refuse events that already happened.

</details>

<details><summary><strong>08 · One item left, two orders at once. How does the command side handle it?</strong></summary>

**Answer:** Optimistic locking: both read version 7; the first write succeeds and bumps the version; the second write, expecting 7, is rejected and retries against current state, where the item is gone.

</details>

<details><summary><strong>09 · How is CQRS different from just adding read replicas?</strong></summary>

**Answer:** A replica copies the same schema in the same kind of database. CQRS read models can be any shape and any store (search index, cache, denormalised table), several at once, each tuned to a query.

</details>

<details><summary><strong>10 · What is event sourcing?</strong></summary>

**Answer:** Persisting every change as an immutable event in an append-only log, and deriving current state by replaying those events with a deterministic function, instead of storing and overwriting the current value.

</details>

<details><summary><strong>11 · What is the difference between a command and an event in event sourcing?</strong></summary>

**Answer:** A command can fail validation. Once validated and accepted it becomes an event: an immutable fact. Consumers cannot reject it, so validation must happen before it is written (or be split into tentative and confirmed events).

</details>

<details><summary><strong>12 · Two withdrawals hit the same event-sourced account at once. What prevents an overdraft?</strong></summary>

**Answer:** Each append specifies the expected stream version. Both load version 3; the first appends v4; the second's append expecting v3 fails, so it reloads, sees the lower balance and re-validates.

</details>

<details><summary><strong>13 · What are snapshots for, and are they the source of truth?</strong></summary>

**Answer:** They store derived state at a version so loading does not replay the whole history. They are only a performance optimisation; the events remain the source of truth and the snapshot can be rebuilt.

</details>

<details><summary><strong>14 · Event sourcing vs change data capture?</strong></summary>

**Answer:** CDC extracts low-level row changes from a mutable database the application is unaware of, and can be compacted to the latest value per key. Event sourcing has the application write high-level domain events as the source of truth, which cannot be compacted because later events do not replace earlier ones.

</details>

<details><summary><strong>15 · Give four benefits of event sourcing.</strong></summary>

**Answer:** A complete audit trail; reconstructing state at any past time and replaying to debug; building new read models or features from existing history; and simpler atomicity because one action is one appended event. Bugs in derived data can be fixed by replaying.

</details>

<details><summary><strong>16 · Give four costs of event sourcing.</strong></summary>

**Answer:** Event schemas must be supported forever (versioning, upcasting); querying needs separate read models; logs grow and cannot be compacted; deleting personal data conflicts with immutability. Plus a steep learning curve and eventual consistency.

</details>

<details><summary><strong>17 · How can an event-sourced system honour a GDPR deletion request?</strong></summary>

**Answer:** Keep personal data out of events where possible, or encrypt each person's data with their own key and delete the key (crypto-shredding), leaving the events unreadable. Some event stores support redaction.

</details>

<details><summary><strong>18 · Does CQRS require event sourcing? Does event sourcing require CQRS?</strong></summary>

**Answer:** CQRS does not: read models can be fed by an outbox or CDC from normal tables. Event sourcing technically does not, but in practice you need CQRS read models because querying across event streams is impractical.

</details>

<details><summary><strong>19 · When would you not use CQRS or event sourcing?</strong></summary>

**Answer:** For simple CRUD where reads and writes look alike, small systems, or teams new to the patterns. The extra models, eventual consistency and tooling cost more than they return. Apply them to the specific contexts (ledgers, order history, search) that need them.

</details>

<details><summary><strong>20 · Why does DDIA say normalisation vs denormalisation debates become "largely irrelevant" with CQRS?</strong></summary>

**Answer:** Writes go to a write-optimised log or store, and any number of read-optimised, denormalised views are derived from it by a process that keeps them consistent with the source. You no longer have to pick one schema for both jobs.

</details>

<details><summary><strong>21 · Why don't an audit log table or database triggers fully replace event sourcing?</strong></summary>

**Answer:** An audit log captures intent but is a second copy that code paths and batch jobs can forget to write, so it drifts. Triggers and temporal tables cannot be skipped but record row images ("60 → 40"), not intent ("20 withdrawn for order 123"). Event sourcing records the intent and makes it the only way to save a change.

</details>

<details><summary><strong>22 · What four things does every event carry, and how do you rebuild state from them?</strong></summary>

**Answer:** Aggregate id, sequence number, event type and event data (plus metadata such as who and when). Load the aggregate's events ordered by sequence number, start from an empty object, and apply each event in order.

</details>

<details><summary><strong>23 · A deposit was recorded as 60 but should have been 50. How do you fix it?</strong></summary>

**Answer:** Never edit the old event. Append a compensating event that removes the extra 10. The wrong entry stays visible and the history explains the correction, as with an accountant's correcting entry.

</details>

<details><summary><strong>24 · Does an event-sourced service need a transactional outbox to publish events?</strong></summary>

**Answer:** No. The event store already is the reliable record of what happened. A publisher reads new events from the store and sends them to the broker.

</details>

<details><summary><strong>25 · Which aggregates need snapshots, and how do you decide?</strong></summary>

**Answer:** Long-lived aggregates with long histories (a ten-year bank account), not short-lived ones (an hour-long cart). Load cost depends on one aggregate's history length. Measure, and add snapshots when real loads get slow, for example over about 50 ms.

</details>

<details><summary><strong>26 · A withdrawal handler checks the balance. Should it read the balance projection?</strong></summary>

**Answer:** No. Projections are eventually consistent and may be stale. Replay the aggregate from the event store (with its snapshot) and validate against that, then append with the expected version.

</details>

<details><summary><strong>27 · How do you control storage growth in an event store without losing history?</strong></summary>

**Answer:** Archive closed aggregates (closed accounts, completed orders) to cold storage after a retention window, keeping them readable for audit and support. Archiving changes where events live, not whether they exist.

</details>

<details><summary><strong>28 · Why does event sourcing usually fail in practice, according to your course?</strong></summary>

**Answer:** Team reasons, not performance: unfamiliar thinking in facts and replays, the need for stream-reading and replay tooling, versioning discipline forever, onboarding time, and reviews that must catch events recording intent badly.

</details>

---

**Sources:** your microservices course lessons on CQRS (introduction, the problem with CRUD, the solution, inner workings, issues and performance implications) and Event Sourcing (introduction, the problem with storing only current state, the solution, architecture, performance implications and special considerations, use cases and system design examples); DDIA ch. 11 (event sourcing, commands vs events, deriving state, CDC comparison, CQRS and read views, concurrency control, limits of immutability); Building Microservices ch. 11 (CQRS); Web Scalability for Startup Engineers ch. 7 (event sourcing in event-driven architecture).
