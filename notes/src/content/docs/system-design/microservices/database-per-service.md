---
title: Database per Service
description: Each service owns its data store privately, what a shared database costs, what you give up (joins and transactions), isolation levels, polyglot persistence and cross-service reads.
sidebar:
  order: 4
---

:::note[Key points]
- **The rule:** each service owns its data store privately. One team owns the schema, one service reads and writes the tables, and every other service goes through that service's **API**. No direct connections, not even a quick read. The API is the contract; the database is an internal detail like a private field.
- A **shared database** looks convenient (joins, one transaction, one backup) but couples teams through tables nobody formally owns: **schema coupling** (a column rename breaks someone else at run time), **performance interference** (a report exhausts the connection pool and checkout times out), **one failure domain**, a **coordination tax** on every migration, and **one engine** forced on everyone.
- Private data gives **independent deploys, independent scaling, failure isolation and free choice of database** (polyglot persistence).
- You give up two tools: **cross-service joins** (replaced by **API composition**, local copies or a CQRS read model) and **cross-service transactions** (replaced by **sagas**).
- Isolation comes in three levels: private schema on a shared server, separate database on a shared server, separate server. The rule is about **ownership, not hardware**; start at level one and move up without changing any API.
- Reference data (country codes, categories): one owner publishes changes as events; every service keeps a local read-only copy.
- Costs: network round trips and N+1 calls, duplicated and eventually consistent data, more databases to operate. Mitigate with **batch endpoints** first, then caching, then read models; managed databases for operations.
- Fits several teams with real boundaries. A small system run by one team, or data whose value is in joins across the would-be boundary, is better with one database.
:::

## 1. The pattern

Each microservice owns exactly one data store (relational, document, key-value). Its tables are private.

- **One writer, one schema, one API in front.** Only the owning team defines the schema; only the owning service reads and writes; no other code knows the table names.

:::caution[Why so strict]
Two teams share a table. The inventory team adds an index; every write now updates it; the order team's writes slow down that afternoon with no warning, because no contract exists between a team and a shared table.
:::

> **The API is the contract.** Behind it the owning team can rename columns, add indexes or change engine without breaking anyone.

<iframe class="viz" src="/notes/viz/database-per-service/db-per-service-diagram.html" title="Each service owns its database" loading="lazy"></iframe>

> Building Microservices: "avoid database integration at all costs". A shared database exposes internal representation, ties every consumer to one technology, and spreads behaviour that should live in one service across many.

## 2. The problem: one shared database

Example: OrderService, InventoryService and a nightly reporting job all read and write the same tables.

| Cost | What happens |
| --- | --- |
| Schema coupling | Inventory renames stock\_count to available\_units; its own deploy passes; that night the report's SQL string fails at run time. No compiler or shared test could warn anyone |
| Performance interference | The report scans millions of rows; CPU, memory and disk contention slow OrderService writes; the scan holds connections until the pool and server connection cap are exhausted; checkout times out |
| One failure domain | The database is down for ten minutes: orders, inventory and reports all stop. During a sale you must scale the whole database for everyone |
| Coordination tax | Every migration touches tables other teams read, so every migration needs everyone's sign-off; releases serialise; a one-line column change waits two weeks |
| One engine for all | The report wants a scan-friendly store, inventory wants fast small writes; both get whatever was chosen years ago |

:::note
The services **looked** independent while being coupled at the data level.
:::

## 3. What changes, and what you give up

**Gains, immediately**

- **Independent deploys:** schema changes need one team's sign-off; nobody else reads those columns.
- **Independent scaling and failure:** one store's load or outage stays with its service.
- **Free database choice:** each service picks the engine that fits its data.

**Losses, which interviewers will ask about**

| Lost tool | Replacement | Where |
| --- | --- | --- |
| Cross-service SQL join | **API composition**: a caller fetches from several services and combines results in code. Or a local read-only copy, or a dedicated read model | Sections 6 and 7; CQRS and Event Sourcing |
| Cross-service transaction | A **saga**: a sequence of local transactions with compensations | Sagas |
| Foreign keys across services | Application-level checks and clean-up; the business decides what happens when a referenced record disappears | Decomposition and Strangler Fig |

> You trade two in-database conveniences for independence between services. With several teams, that trade is usually worth it.

## 4. Three levels of isolation

| Level | Isolates | Does not isolate | Cost | Pick when |
| --- | --- | --- | --- | --- |
| 1. Private schema on a shared server (own login, sees only its schema) | Ownership | Performance and failure: heavy queries and server crashes still hit everyone | Lowest | Small systems, early migrations, tight budgets |
| 2. Separate database on a shared server (own users, settings, backups) | Ownership, access control, per-service restore | CPU, memory, disk; server crash stops everyone | Low | Teams need separate credentials and backups |
| 3. Separate server per service | Ownership, performance, failure | Nothing shared | Highest: backups, monitoring, upgrades per server | High load, strict uptime, independent scaling |

:::note
The rule is about **ownership, not hardware**. Level one is still Database per Service as long as no other service touches the tables, and you can move up a level later without changing any API.
:::

:::caution[Building Microservices' warning]
One server hosting many schemas is a single point of failure, so make it as resilient as possible.
:::

## 5. Polyglot persistence

Once data is private, each service can pick the store that fits its data.

| Service | Store | Why |
| --- | --- | --- |
| Orders | Relational | Transactions, fixed structure, exact numbers |
| Product catalogue | Document store | Products have varied fields |
| Sessions / cart | Key-value store | Fast lookup by one key |
| Product search | Search index | Ranked keyword queries in milliseconds |
| Viewing history (streaming) | Wide-column store | Huge volume of small writes spread across machines |
| Billing | Relational | Exact amounts and an audit trail |
| Recommendations | Own store of precomputed lists | Refreshed by a batch job |

:::tip[Rule of thumb]
Every new engine is something the team must learn and operate. Pick a different engine only when the default clearly fits badly.
:::

See Data Models and Choosing a Database.

## 6. Shared reference data

Small, rarely changing data needed everywhere (country codes, product categories).

- Do **not** share one table; that breaks the rule.
- **One service owns the master copy** and is the only place it changes. On change it **publishes an event**; every other service keeps a **local read-only copy** and updates it from the event.
- Copies lag by seconds; harmless for data that changes a few times a year, and every read stays local and fast.
- Building Microservices' simpler alternatives for truly static data: duplicate it per service, or ship it as code or configuration (often the simplest); a dedicated service only if the data is large or rule-heavy.

## 7. Reads across services

**API composition**

<iframe class="viz" src="/notes/viz/database-per-service/api-composition-steps.html" title="Shared database versus API composition" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/database-per-service/api-composition-diagram.html" title="API composition: parallel calls joined in memory" loading="lazy"></iframe>

- **Latency adds up.** Five sequential calls pay five round trips; in parallel, the slowest call sets the total.

:::caution[N+1]
Fetch an order, then one catalog call per line: 50 calls for 50 lines. A **batch endpoint** (many ids in, many results out) turns it into one.
:::

- Partial failure: decide what to return if one service is down (omit the section, serve cached data). See Timeouts, Retries, Circuit Breakers and Bulkheads.
- The composer can live in an API gateway or BFF (Load Balancers, Reverse Proxies and API Gateways).

**Local copies and read models**

- Keep a read-only copy of another service's data, updated from its events. Fast reads, eventual consistency (milliseconds to seconds).
- Design reads to tolerate the delay: a three-second-old product name on order history is fine; a payment check is not, so keep it in the owning service.
- When one query spans many services, build a **dedicated read model** fed by events (CQRS).

**Reporting** (Building Microservices)

| Option | How | Trade-off |
| --- | --- | --- |
| Service calls | Reporting system calls each service's API, maybe batch export endpoints (202 + file) | Lots of HTTP overhead; APIs that exist only for reporting |
| Data pump | A program owned and deployed **by the service team** copies its data into a reporting database on a schedule | An accepted exception to "no DB integration" because the same team owns both sides; reporting schema becomes a published API |
| Event data pump | A subscriber turns the service's public events into reporting rows | Coupled only to events, fresher data, sends deltas; needs all data in events, may not scale like bulk copies |
| Backup data pump | Use existing backups as the source (Netflix with Cassandra) | Good for very large volumes |

## 8. Performance implications and costs

| Cost | Detail | Mitigation |
| --- | --- | --- |
| Network round trips | A join becomes several HTTP calls; N+1 turns one join into dozens of calls | **Batch endpoints first** (cheapest, removes the largest read cost); parallel calls |
| Duplicated data | Local copies use storage and lag behind | Accept eventual consistency where safe; keep critical reads in the owner |
| More databases to run | Backups, monitoring, upgrades, access control multiply by the number of databases, and each engine type needs its own skills | Managed cloud databases (provider handles backups, patching, failover); limit engine variety |
| Access control | Each database needs its own credentials, network rules, audit trail; one gap lets a team read tables directly and break the rule | Per-service credentials; network policies so only the owner can reach its database |
| Cross-service writes | No shared transaction | Sagas, outbox (Delivery Guarantees, Idempotency and the Outbox) |

:::tip[Order of mitigations for reads]
Batch endpoints, then caching, then a read model only when a query spans many services.
:::

## 9. When it fits, and when it does not

| Fits | Does not fit |
| --- | --- |
| Several teams each own a service and want their own release schedule (the strongest signal: more than one team writes the data) | A small system run by one team: one database keeps joins, transactions and one backup |
| Very different data shapes (orders, documents, search text) | Data whose value is in joins across the would-be boundary; most queries would cross service lines |
| Very different load per service | Strict all-or-nothing writes across those same boundaries (money moving between two services as one unit) |
| Independent deployment matters more than simple queries | |

## 10. Where it shows up in interviews

- Every microservices design: "Each service owns its data; others go through its API."

:::tip[Strong answer]
Name the **isolation level** you chose, say that **joins become API composition** (with batch endpoints or a read model) and that **shared transactions become sagas**.
:::

- Example: "Orders in Postgres, catalogue in a document store, cart in Redis, search in Elasticsearch. The product page composes Catalog, Search and Cart through their APIs."
- Follow-ups: "How do you show an order with product names?" (batch call or local copy). "How do you do reporting?" (event data pump into a warehouse). "Why not a shared DB?" (the five costs). "Is a schema per service on one server acceptable?" (yes for ownership; not for performance or failure isolation).

:::danger[Common mistakes]
- Services quietly reading each other's tables.
- One shared reference-data table.
- N+1 calls with no batch endpoint.
- Promising strong consistency across services.
- Splitting data whose value is in joins.
- A database per service for a two-person team.
:::

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · State the Database per Service rule precisely.</strong></summary>

**Answer:** Each service owns one private data store. Only its team defines the schema, only it reads and writes the tables, and every other service accesses the data only through its API, never by connecting to the database.

</details>

<details>
<summary><strong>02 · Name the five costs of a shared database.</strong></summary>

**Answer:** Schema coupling (changes break other teams at run time), performance interference (one heavy query slows or blocks everyone), one failure domain, a coordination tax on every migration and release, and one engine forced on every service.

</details>

<details>
<summary><strong>03 · Inventory renames a column and the nightly report fails. Why did nothing warn them?</strong></summary>

**Answer:** The report's SQL is a plain string checked only at run time, and no contract recorded that reporting depended on that column. Shared tables are an unwritten agreement nobody can see.

</details>

<details>
<summary><strong>04 · How can a reporting job make checkout time out on a shared database?</strong></summary>

**Answer:** Its big scan competes for CPU, memory and disk, and holds connections until the pool and the server's connection cap are exhausted, so checkout requests wait for connections and time out.

</details>

<details>
<summary><strong>05 · What three freedoms does Database per Service give?</strong></summary>

**Answer:** Independent deploys (schema changes need one team), independent scaling and failure isolation, and free choice of database engine per service.

</details>

<details>
<summary><strong>06 · What two tools do you lose, and what replaces each?</strong></summary>

**Answer:** Cross-service joins, replaced by API composition, local copies or a CQRS read model. Cross-service transactions, replaced by sagas of local transactions with compensations.

</details>

<details>
<summary><strong>07 · Describe the three isolation levels and what each isolates.</strong></summary>

**Answer:** Private schema on a shared server (ownership only); separate database on a shared server (ownership plus access control and per-service backups); separate server (ownership, performance and failure). Cost rises with each level.

</details>

<details>
<summary><strong>08 · Is a private schema per service on one shared server really Database per Service?</strong></summary>

**Answer:** Yes, if no other service ever touches its tables: the rule is about ownership, not hardware. It does not give performance or failure isolation, and you can move to separate servers later without changing any API.

</details>

<details>
<summary><strong>09 · What is polyglot persistence, and what is its hidden cost?</strong></summary>

**Answer:** Each service picks the store type that fits its data (relational orders, document catalogue, key-value sessions, search index). The cost is that every new engine needs skills and operations, so only diverge when the default clearly fits badly.

</details>

<details>
<summary><strong>10 · How should every service get country codes?</strong></summary>

**Answer:** One service owns the master copy and publishes an event on change; each service keeps a local read-only copy updated from those events. Reads stay local; a few seconds of lag is harmless for rarely changing data. For truly static data, shipping it as code or config is often simplest.

</details>

<details>
<summary><strong>11 · What is the N+1 problem here and how do you fix it?</strong></summary>

**Answer:** Fetching an order then calling the catalog once per line item: 50 lines means 50 calls. Add a batch endpoint that accepts many ids and returns many results, turning it into one call.

</details>

<details>
<summary><strong>12 · In what order should you apply read mitigations?</strong></summary>

**Answer:** Batch endpoints first (cheapest, largest win), then local caching or copies if latency is still too high, then a dedicated read model only when a query spans many services.

</details>

<details>
<summary><strong>13 · Which reads can tolerate a local, slightly stale copy, and which cannot?</strong></summary>

**Answer:** Display data such as a product name on order history can be seconds old. Decisions such as a payment or balance check must read the owning service's current data.

</details>

<details>
<summary><strong>14 · How do you do company-wide reporting without breaking the rule?</strong></summary>

**Answer:** Push data into a reporting database: an event data pump subscribing to each service's public events (looser coupling, fresher data), or a data pump built and deployed by the owning team alongside its service. Avoid reporting systems querying service databases directly.

</details>

<details>
<summary><strong>15 · Why is access control a real risk with this pattern?</strong></summary>

**Answer:** Each database needs its own credentials and network rules. One gap lets another team read the tables directly, quietly reintroducing shared-database coupling. Use per-service credentials and network policies so only the owner can connect.

</details>

<details>
<summary><strong>16 · When should you not use Database per Service?</strong></summary>

**Answer:** A small system run by one team, data whose value comes from joins across the would-be boundary, or strict all-or-nothing writes across those boundaries. One database keeps joins, transactions and simple operations.

</details>

<details>
<summary><strong>17 · What is the strongest signal that the pattern fits?</strong></summary>

**Answer:** More than one team writes the data and wants to release independently. Private databases replace cross-team schema meetings with an API contract.

</details>

---

**Sources:** your microservices course lessons on Database per Service (introduction, the problem with one shared database, the solution, architecture, performance implications and special considerations, use cases and system design examples); Building Microservices ch. 4 (the shared database), ch. 5 (shared static data, reporting: service calls, data pumps, event and backup data pumps) and ch. 11 (shared database infrastructure).
