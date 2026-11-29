---
title: "API Design"
description: Designing the API contract for an interview or a real system - resources, pagination, filtering, ETags, idempotency, versioning, when REST does not fit, security and rate limits.
sidebar:
  order: 3
---

:::note[Key points]
- In an interview the API step gets about **5 minutes**: one endpoint per functional requirement, REST by default, then move on. Overspending here is the common mistake.
- Model **resources, not actions**: plural nouns, path for identity, query string for optional filters, sorting and pagination, body for the payload.
- **Paginate anything that can grow.** Offset is simple and allows page jumps, but deep pages are slow and rows shift. A **cursor** (keyset on a unique, indexed sort) costs the same on every page and stays correct while data changes.
- **Retries must be safe:** idempotent methods, and an **Idempotency-Key** on any POST that creates money or bookings.
- **Evolve additively.** Adding fields and optional parameters is safe if clients are tolerant readers; removing, renaming or changing meaning waits for a new version (/v2) that runs beside the old one.
- **Conditional requests** (ETag + If-None-Match) turn repeat downloads into tiny 304s; ETag + If-Match gives optimistic concurrency on writes.
- Leave plain REST only for a named pressure: long work becomes a **job resource** (202 Accepted), many items become a **batch**, a crowded screen gets a **composite read or GraphQL**, hot internal paths get **gRPC**.
- Every endpoint is **authenticated and authorised** by default; identity comes from the token, never the body.
:::

Protocol mechanics (methods, status codes, REST vs gRPC vs GraphQL, TLS) live in HTTP, REST, gRPC and GraphQL. This page is about designing the contract on top of them.

## 1. The API step in an interview

1. Take each functional requirement and write the endpoint that serves it.
2. Name the resources after the core entities you already listed.
3. Show the request shape and the important response fields.
4. Say which endpoints need authentication and how (JWT or session).
5. Add the strong signals where they apply: pagination on lists, an idempotency key on payments or bookings, rate limits on abuse-prone endpoints.

- Mention internal RPC between services in the high-level design rather than here, unless asked.

:::tip
Exact status codes matter less than getting the split right: **4xx = caller's fault, do not retry**; **5xx = server's fault, may retry**.
:::

## 2. Resource modelling

Ticketmaster example:

```txt
GET    /events                         list events (filters in the query string)
GET    /events/{id}                    one event
GET    /venues/{id}                    one venue
GET    /events/{id}/tickets            tickets for an event (parent is required)
POST   /events/{id}/bookings           create a booking
GET    /bookings/{id}                  read a booking
```

- **Nouns, plural. /getUserBookings or /startGame is RPC wearing REST clothing.** Use GET /users/{id}/bookings, PATCH /games/{id} with a status.
- **Nest when the parent is required** (/events/{id}/tickets). **Stay flat and filter when it is optional** (/tickets?event_id=123&section=VIP).
- **Where data goes:** path parameters identify a required resource; query parameters narrow, sort or page; the body carries what is being created or changed.

```txt
POST /events/123/bookings?notify=true
Idempotency-Key: 6f1c...
{ "tickets": [ { "section": "A", "quantity": 2 } ], "payment_method": "pm_123" }
```

- A derived, read-only view is still a noun: GET /order-details/{id} is a resource, not an action.

## 3. Design principles

| Principle | What it means in practice |
| --- | --- |
| Resources, not actions | Nouns in paths; HTTP methods are the verbs |
| Consistency | Same parameter names (status, never sometimes state), same envelope, same id format everywhere |
| Least surprise | GET never changes data; 200 means it worked; errors never travel inside a 200 |
| Stateless | Each request carries its own identity, so any server can serve it |
| Safe retries | Idempotent methods, idempotency keys for creates |
| Bounded responses | Paginate every list and cap the page size |
| Secure by default | Every endpoint authenticated and authorised unless deliberately public |
| Evolve without breaking | Add, never remove or rename inside a version |
| Actionable errors | Right 4xx/5xx class, a stable machine-readable code, a human message |

:::tip[Say it in the interview]
Use the principles as justifications out loud ("I'll cap limit at 100 so a list can't return a million rows") rather than reciting the list.
:::

## 4. Pagination

> Pagination splits a large collection into pages the client requests one at a time. It bounds payload size and protects the database from unbounded queries.

**Offset** (`?limit=100&offset=200`, or page numbers)

<iframe class="viz" src="/notes/viz/api-design/pagination-steps.html" title="Offset versus cursor pagination" loading="lazy"></iframe>

*Interactive: twelve rows, newest first, three per page. Offset pagination re-reads every earlier row for each page (page 4 reads 12 rows to return 3). An insert above the reader shifts rows down so page 2 repeats a row already seen (duplicate); a delete above the reader shifts rows up so a live row is never returned (skip). The same insert and delete under a cursor ("3 rows after id 10") cause neither problem and each page reads only the rows it returns. A last step lets you pick offset or cursor, read pages, and insert or delete rows between them.*

```sql
SELECT id, name FROM products ORDER BY created_at DESC LIMIT 100 OFFSET 200;
```

- Simple, maps to "page 3 of 50", allows jumping to any page, easy total count.
- **Deep pages are slow.** An index knows order, not position, so OFFSET 900000 reads and discards 900,000 entries. Every page repeats all the earlier work; a full walk of n rows costs about n² / 2 reads.
- Course example: 1.2M products, 100 per page: **about 7.2 billion entries read and 4 hours** for a full sync.
- Adding an index does not help, because the question is still "what is at position X".
- **Rows shift.** A page number names a position, not a row. An insert above you pushes a row onto the next page (duplicate);
  - a delete above you pulls a row back onto a page you already read (skip). Skips are worse: a sync job that deletes "missing" items removes live data.
- Rate limiters count requests, not cost, so a 1.8 s deep page and a 3 ms page each count as one.

**Cursor / keyset** (`?limit=100&cursor=eyJ...`)

*Diagram: the client sends the last key it saw; the database seeks to that key in the index and returns the next 100 rows, so every page reads the same small number of entries.*

```sql
-- next page after the last row the client received
SELECT id, name FROM products
WHERE (created_at, id) < ('2026-11-01T09:00:00Z', 1250401)
ORDER BY created_at DESC, id DESC
LIMIT 100;
```

- The client asks for "the 100 rows after the last one I saw". The database seeks straight to that key in the index, so page 2 and page 11,999 cost the same (about 3 ms). <mark>Same full sync: 36 seconds instead of 4 hours.</mark>
- Correct while data changes: the cursor names a row, not a position. Deletes shift nothing; new rows land in a predictable place.
- Resumable: a job that crashes keeps its last cursor and continues.
- **Keyset** is the query technique (WHERE key > last_key). **Cursor** is the API shape: an **opaque** token (often base64 of the last sort values, ideally signed) that the client passes back untouched. Opaque cursors let you change what is inside without a new API version.
  - It decouples client implementation from internal database schema details, permitting server-side sort rules to change without breaking client integrations.

```json
{ "items": [ ... ], "next_cursor": "eyJzb3J0IjoiaWQiLCJhZnRlciI6NDgyMTN9" }
```

`next_cursor: null` means the end.

*Diagram: the request and response loop. The client sends cursor and page size; the server returns items plus a next_cursor, and the client passes that back for the following page until next_cursor is null.*

**Implementation details worth saying out loud**

- **Fetch limit + 1 rows.** Ask the database for one more row than the page size. If fewer than limit + 1 come back, this is the last page and next_cursor is null.
  - Otherwise drop the extra row from the response and build next_cursor from it (or from the last row returned). This answers "is there a next page?" without a COUNT.

```sql
SELECT * FROM users
WHERE id < :last_seen_id
ORDER BY id DESC
LIMIT 11;   -- page_size 10, plus one to detect the end
```

:::caution[Totals cost a second query]
Offset APIs that return total_record and total_pages run SELECT COUNT(\*) on every request, which is **itself a full scan** on a large table. Cursor APIs usually drop it, cache it, or return an estimate.
:::

:::tip[Encode every cursor, even an offset one]
Return a base64 next_cursor whatever is underneath:

- Offset pagination: it can wrap page=3\|offset=20.
- Keyset: it wraps the last sort values.

Clients always send **cursor + page_size**, so the server can switch from offset to keyset later without changing the contract.
:::

:::note[The tie-breaker rule]
Cursor columns must be unique and ordered, so the sort must be a **total order**. End every sort with the unique id, and back it with a matching composite index.

- (first_name, id) for a name sort; (created_at, id) for a time sort.
- Without the index the query gets slower.
:::

:::danger[Why it matters]
With created_at alone, 500 products imported in the same second break it.

- Using \< skips the other 400.
- Using \<= repeats the same 100 forever.
:::

**What cursors give up**

| Lost | Workaround |
| --- | --- |
| Jump to page N | None; offer filters instead |
| Cheap total count | Omit it or return an estimate |
| Parallel page fetching | Parallel readers split by id range |
| Snapshot | A row changed behind you keeps its old value until the next pass |
| Free sort orders | One index per offered sort order |

*Diagram: decision. Do clients read deep into a list that changes while they read? No (short list, or users want page numbers): offset, with a max depth (e.g. 50 pages). Yes (feeds, infinite scroll, syncs, exports): cursor on a unique, indexed sort key.*

| Situation | Choice |
| --- | --- |
| Partner syncs the whole catalogue nightly | Cursor on id |
| Infinite-scroll feed with constant inserts | Cursor on (created_at, id) |
| Seller dashboard with 40 open orders | Offset, the list is short |
| Search results, users rarely pass page 5 | Offset, capped depth |
| Admin UI that needs "page 5 of 50" | Offset with total count |

:::tip[In an interview]
Having pagination at all matters more than which kind; offset is acceptable for most designs. Reach for cursors when the list is a feed, very long, or read by programs.
:::

## 5. Filtering, sorting and search

- **Filters are query parameters** on the same collection: GET /orders?status=confirmed&customer_id=cus_81M. Not /orders/status/confirmed, which makes a filter look like an identity.
- One named parameter per field, using the same representation as the resource (opaque ids, published enum strings, RFC 3339 UTC times, money with currency).
- Publish one rule for combining: different fields AND; repeated values of one field OR (?status=confirmed&status=processing).
- **Ranges use two half-open bounds:** created_at_gte and created_at_lt. Adjacent windows then neither overlap nor drop the boundary moment.
- **<mark>Reject unknown parameters with 400.</mark>** <mark>A typo like statsu silently ignored returns the unfiltered list with 200, and wrong data flows into reports.</mark>
- **Do not ship an expression language by accident** (?filter=(a OR b) AND c). It needs a grammar, escaping, type errors, security review and query-cost control, forever. Publish the filters named callers need.
- **Every filter is a performance promise.** Before adding one, ask whether storage can serve it without a full scan at realistic size.
- **Sorting** from an allowlist: sort=-created_at (leading minus = descending). Unknown sort fields return 400. The default sort is part of the contract.
- **A cursor belongs to one query.** Reusing it with a different filter or sort returns 400 (e.g. cursor_query_mismatch); the server can sign a fingerprint of the query into the cursor.
- **Filtering is not search.** Filters apply exact structured conditions; search ranks text matches, usually from a separate index with an indexing delay. Give search its own resource (GET /search-results?query=...) with documented freshness. See Search and Inverted Indexes.

## 6. Conditional requests and ETags

A conditional request asks the server to act only if the resource is (or is not) in a version the client names.

**Validators the server sends**

| | ETag | Last-Modified |
| --- | --- | --- |
| What | Opaque version token (hash, revision number) | Timestamp of last change |
| Read check | If-None-Match | If-Modified-Since |
| Write check | If-Match | If-Unmodified-Since |
| Precision | Exact; catches several changes per second | One second; misses fast or same-second edits, depends on clocks |
| Best for | APIs, dynamic content | Static files |

**Cheaper reads (cache revalidation)**

*Diagram: the client calls GET /events/123 and the server replies 200 OK with ETag "v7" and the full body. Later, when its cache is stale, the client calls GET /events/123 with If-None-Match "v7". If unchanged, the server replies 304 Not Modified with no body. If changed, it replies 200 OK with ETag "v8" and the new body.*

- A 304 has no body, so it saves bandwidth, server work and latency. CDNs and browsers rely on it.

> Cache-Control decides *when* to revalidate; the ETag decides *whether* anything changed. See Content Delivery Networks.

**Safe concurrent writes (optimistic concurrency)**

```txt
GET   /documents/42            -> 200, ETag "v7"
PATCH /documents/42            If-Match: "v7"
  -> 200 if still v7
  -> 412 Precondition Failed if someone else wrote v8 first (re-read, re-apply)
```

:::tip
This is the HTTP form of a **compare-and-set**: it prevents lost updates without locks.
:::

See Transactions, Isolation and Concurrency Control.

## 7. Idempotency keys and errors

**Idempotency keys.** The client generates a unique key per logical operation and sends it as Idempotency-Key. The server stores the key with the first result; a retry with the same key gets the stored result instead of a second charge or booking.

Store the key and the side effect in the same transaction, scope keys per client, expire them after a window (Stripe keeps them about 24 hours), and reject the same key with a different body. Full detail: Delivery Guarantees, Idempotency and the Outbox.

**One error envelope everywhere**

```json
{
  "error": {
    "code": "SEAT_UNAVAILABLE",
    "message": "Section A has no seats left.",
    "field": "tickets[0].section",
    "request_id": "req_4C8P"
  }
}
```

- The **code** is stable and clients branch on it; the **message** is for humans and can change.
- request_id ties a client report to your logs and traces.
- The status class tells clients whether to retry: 4xx no (fix the request), 429 and 503 yes after Retry-After, other 5xx with backoff.

## 8. Versioning and evolving an API

> An API's **contract** is everything clients can rely on: paths, parameters, field names, types, meanings, status codes, errors, and any behaviour they can observe (such as default order).

You cannot change client code: partners deploy on their schedule and old mobile builds stay installed for over a year.

**Additive vs breaking**

| Change | Kind |
| --- | --- |
| Add a response field | Additive (old clients ignore it) |
| Add an optional query parameter | Additive |
| Add an endpoint | Additive |
| Remove a field | Breaking |
| Rename a field | Breaking |
| Change a field's type (4000 to "40.00") | Breaking |
| Change a field's meaning (cents to pounds) | Breaking and **silent**: nothing errors, prices are just wrong |
| Add a new enum value | Breaking for strict clients; document that unknown values must be tolerated |

- **Tolerant reader** (Postel's law: be liberal in what you accept): clients use the fields they need and ignore the rest. A strict client that rejects unknown fields turns every addition into a break, so write the rule into the contract.
- DDIA framing: servers usually deploy before clients, so requests need **backward compatibility** (new server reads old requests) and responses need **forward compatibility** (old clients read new responses). Protobuf and Avro encode these rules in the schema; JSON relies on discipline.

**The additive-first rule (expand and contract)**

1. **<mark>Expand inside v1:</mark>** <mark>add the new thing beside the old (add next_cursor while keeping page and total_pages). Clients can move early.</mark>
2. **Contract in v2:** remove the old thing only in a new version that clients choose.

The same pattern applies to database columns; see Deployments and Zero-Downtime Migrations.

**Where the version goes**

| Place | Example | Trade-off |
| --- | --- | --- |
| Path | /v2/events | Obvious in logs and links, simple gateway routing, CDN-friendly. The interview default |
| Header | Accept-Version: 2 | Cleaner URLs; shared caches need Vary on that header |
| Query | ?version=2 | Visible but easy to drop by accident |
| Per API key (server-side) | Stored setting | Client pins a version; used by Stripe |

- One version for the whole public API, not per endpoint, so a client migrates once.
- **Two versions, one codebase:** thin v1 and v2 handlers over one shared service layer; unchanged endpoints share a handler. An adapter that rewrites v2 responses into v1 shape only works when v1 can be computed from v2.
- **Semantic versioning** (MAJOR.MINOR.PATCH) for internal services and client libraries: MAJOR means breaking.
- Internal services rarely need public versions because one organisation controls both sides: server adds, callers move, server removes. **Consumer-driven contract tests** catch breaks before deploy.

**Deprecation and sunset**

*Diagram: four stages in order. 1) v2 ships, v1 deprecated (Deprecation + Sunset headers). 2) Usage reports by API key; contact the biggest callers. 3) Brownouts: v1 returns 410 for 10 min, then 1 h. 4) Sunset date: v1 returns 410 Gone + migration link.*

- Every v1 response carries Deprecation, Sunset (the end date) and a Link to the migration guide.
- **Brownouts** make forgotten clients fail during a short announced window rather than on the final day.
- Give long windows for external clients (the course example uses two years) and cap live versions at two, because each one is code to patch, test and monitor.
- <mark>Every published field is a long commitment: a day to add, years to remove.</mark> Opaque cursors and ids avoid future versions.

## 9. When plain REST does not fit

Name the **trigger** and the **cost**.

| Pressure | Shape | Cost accepted |
| --- | --- | --- |
| Work takes longer than a request deadline (export, video transcode) | **Job resource**: POST /export-jobs returns 202 Accepted + Location; client polls GET /export-jobs/{id} or gets a webhook | Client manages a lifecycle (queued, running, succeeded, failed, cancelled); server stores status and expires results |
| One caller applies the same operation to many independent items | **Bounded batch**: POST /notification-delivery-batches with per-item ids; response has one result per item | Two levels of failure (request and item), max batch size, idempotency, how a batch counts against rate limits |
| One screen needs many resources (14 calls on a slow network) | Embed common summaries; or a **composite read** (GET /order-details/{id}); or **GraphQL** | Larger, screen-shaped responses; more endpoints; or query depth and cost limits, N+1 batching, harder caching |
| High-volume internal calls with small typed messages | **gRPC** | Generated clients, binary payloads harder to inspect, a gateway for browsers |
| Server needs to push live updates | SSE or WebSockets | See Real-Time Communication: Polling, SSE, WebSockets and Webhooks |

*Diagram: the job-resource flow. The client sends POST /export-jobs with an Idempotency-Key. The API replies 202 Accepted with Location /export-jobs/job_81M and enqueues the job for a worker. The client polls GET /export-jobs/job_81M and receives status running, repeating until a terminal state. When the worker reports done with a result_url, the next poll returns status succeeded with the result_url.*

:::danger[Weak answers]
"I'll raise the timeout", "GraphQL is more flexible", "gRPC is faster".
:::

:::tip[Strong answers]
Tie the choice to a named requirement and state what it costs.
:::

Background job mechanics: Job Scheduling and Background Work.

## 10. Security

- **Authentication** (who are you) versus **authorisation** (are you allowed). 401 versus 403.
- **API keys:** long random strings identifying an application. For server-to-server and third-party developers, not end users. Send in the Authorization header, never in URLs (they end up in logs).
- **JWT:** signed token carrying user id, role and expiry. Any service with the verification key validates it without a database lookup. Cost: hard to revoke before expiry, so keep access tokens short-lived and use refresh tokens.
- **Sessions:** opaque id looked up in a shared store. Easy to revoke, one lookup per request.
- **RBAC:** roles (customer, venue_manager, admin) map to permissions. Check ownership too: GET /bookings/{id} needs "authenticated, and owns the booking or is admin". Checking authentication but not ownership is the classic broken object-level authorisation bug.
- Take the user id from the token, never from the body or path.
- Validate every input; cap sizes and page limits.

## 11. Rate limiting, throttling and quotas

| | Rate limit | Throttling | Quota |
| --- | --- | --- | --- |
| Time scale | Seconds to minutes | Real-time reaction to load | Day, month, billing cycle |
| Over the line | Reject with 429 + Retry-After | Delay or queue (slower, not refused) | Block until the period resets |
| Purpose | Fairness, abuse and burst protection | Stability under surges | Plans, billing, cost control |
| Counters | Short-lived, in memory or Redis | Load signals and queues | Durable, must survive restarts |
| Example | 10 booking attempts per minute per user | Above 80% load, slow clients to 2 req/s | 10,000 calls per month on the free tier |

The three combine: AWS API Gateway usage plans have a steady rate, a burst allowance and a quota per API key. Enforce at the gateway or middleware, per user, per IP and per endpoint, and publish remaining and reset headers. In an interview, mention it; design the algorithm only if asked. Algorithms: Rate Limiting.

## 12. Where it shows up in interviews

- Every design's API step. Five minutes, one endpoint per requirement, REST.
- Feeds, timelines, chat history, search results: say which pagination and why.
- Payments, bookings, orders: idempotency key on the create.
- Public or partner APIs (Stripe-style, iwoca-style lending APIs): versioning, deprecation, rate limits and quotas per key.
- Exports, reports, uploads, AI generation: job resource with 202.
- Collaborative editing or inventory: ETag + If-Match for lost updates.

:::danger[Common mistakes]
- Verbs in URLs; POST for everything; errors inside 200.
- Unpaginated lists; inconsistent names.
- User id taken from the body.
- Breaking changes without a version.
- Spending 15 minutes on endpoints.
:::

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · How long should the API step take in an interview, and what goes in it?</strong></summary>

**Answer:** About five minutes. One endpoint per functional requirement, REST, resources named after core entities, request and response shapes, which endpoints need auth, plus pagination on lists and idempotency keys on creates that move money or inventory.

</details>

<details>
<summary><strong>02 · When do you nest a resource in the path, and when do you use a query filter?</strong></summary>

**Answer:** Nest when the parent is required to identify the child (/events/{id}/tickets). Use a flat collection with a query filter when the filter is optional (/tickets?event_id=123&section=VIP).

</details>

<details>
<summary><strong>03 · Why are deep offset pages slow, and why does adding an index not fix it?</strong></summary>

**Answer:** The index knows order, not position, so OFFSET N reads and discards N entries every time; a full walk costs about n²/2 reads. An index only helps when the query starts from a known value (WHERE id > 48213), which is what keyset/cursor pagination does.

</details>

<details>
<summary><strong>04 · How can offset pagination return duplicates and skip rows?</strong></summary>

**Answer:** A page number names a position, not a row. An insert above the reader pushes a row onto the next page (duplicate); a delete above pulls a row back onto a page already read (skip). Cursors name a row, so neither happens.

</details>

<details>
<summary><strong>05 · Why must a cursor sort end with a unique id?</strong></summary>

**Answer:** Without a total order, rows with equal sort values (500 products with the same created_at) have no defined position. Using \< skips the rest of the tie; \<= repeats the same page forever. Compare (created_at, id) as a pair with a matching composite index.

</details>

<details>
<summary><strong>06 · What do you give up by using cursors instead of offsets?</strong></summary>

**Answer:** Jumping to page N, a cheap total count, parallel page fetching from one cursor, and snapshot semantics. You also need an index per offered sort order.

</details>

<details>
<summary><strong>07 · Why make cursors opaque?</strong></summary>

**Answer:** Clients pass them back unchanged and never build them, so the server can change what is inside (id to (created_at, id)) without a new API version. Signing them stops tampering and lets the server reject a cursor reused with different filters.

</details>

<details>
<summary><strong>08 · A client sends ?statsu=confirmed. What should the API do, and why?</strong></summary>

**Answer:** Return 400 naming the unknown parameter. Ignoring it returns the unfiltered list with 200, and the client silently acts on wrong data.

</details>

<details>
<summary><strong>09 · How do ETag and If-None-Match reduce load?</strong></summary>

**Answer:** The server tags each version with an ETag. The client revalidates with If-None-Match; if unchanged the server returns 304 with no body, saving bandwidth, server work and latency. If changed, it returns 200 with the new body and ETag.

</details>

<details>
<summary><strong>10 · Why is ETag more reliable than Last-Modified?</strong></summary>

**Answer:** Last-Modified has one-second precision and depends on clocks, so two changes in the same second or a rewrite with the same time can go unnoticed. An ETag is derived from the content or a version number, so any change produces a new tag.

</details>

<details>
<summary><strong>11 · Two users edit the same document. How does HTTP prevent a lost update without locks?</strong></summary>

**Answer:** Each sends its write with If-Match set to the ETag it read. The first succeeds and the version changes; the second gets 412 Precondition Failed and must re-read and re-apply. It is a compare-and-set over HTTP.

</details>

<details>
<summary><strong>12 · Classify each as additive or breaking: add a field; rename a field; change price from cents to pounds; add an enum value.</strong></summary>

**Answer:** Adding a field is additive. Renaming is breaking. Changing units is breaking and silent, the most dangerous kind. A new enum value breaks strict clients, so the contract must say clients tolerate unknown values.

</details>

<details>
<summary><strong>13 · You need to replace page/total_pages with next_cursor on a public API. What is the plan?</strong></summary>

**Answer:** Expand first: add next_cursor and the cursor parameter inside v1 so clients can move now. Remove page and total_pages only in v2. Mark v1 deprecated with Deprecation and Sunset headers, track v1 usage per API key, run brownouts, then return 410 Gone after the sunset.

</details>

<details>
<summary><strong>14 · Path versioning or header versioning?</strong></summary>

**Answer:** Path (/v2/...) is visible in logs and links, routes easily at the gateway and works with CDN caching unchanged; it is the interview default. Header versioning keeps URLs clean but shared caches need Vary on the header and it is easy to miss when debugging.

</details>

<details>
<summary><strong>15 · What is a tolerant reader, and why does versioning depend on it?</strong></summary>

**Answer:** A client that uses only the fields it needs and ignores unknown ones (Postel's law). Additive changes are only safe if clients behave this way; a strict client turns every new field into a breaking change.

</details>

<details>
<summary><strong>16 · An export takes three minutes. How should the API look?</strong></summary>

**Answer:** POST /export-jobs with an Idempotency-Key returns 202 Accepted and a Location for the job. The client polls GET /export-jobs/{id} (or receives a webhook) until a terminal state, then downloads from result_url. Cost: the client manages a lifecycle and the server stores status and expires results.

</details>

<details>
<summary><strong>17 · A mobile screen needs 14 calls. What are your options and their costs?</strong></summary>

**Answer:** Embed always-needed summaries (bigger responses, possibly stale snapshots); add a composite read like GET /order-details/{id} (another screen-shaped endpoint); or GraphQL if several clients need different shapes (query cost limits, N+1 batching, harder caching). A BFF per client is another home for the composite read.

</details>

<details>
<summary><strong>18 · Why can't the server trust the user id in the request body, and what bug does missing an ownership check cause?</strong></summary>

**Answer:** The body is attacker-controlled; identity must come from the verified token. If you check authentication but not ownership, any logged-in user can read GET /bookings/{someone_else's_id}: broken object-level authorisation.

</details>

<details>
<summary><strong>19 · JWT or server-side session?</strong></summary>

**Answer:** JWT is validated locally by any service with the key, so no lookup per request, but cannot easily be revoked before expiry; keep it short-lived with refresh tokens. Sessions need a shared-store lookup but are revoked instantly.

</details>

<details>
<summary><strong>20 · Distinguish rate limiting, throttling and quotas.</strong></summary>

**Answer:** Rate limiting caps requests per short window and rejects the excess with 429. Throttling slows or queues requests under load instead of refusing them. A quota caps total usage over a long period (per month, per plan) and blocks until it resets; its counters must be durable.

</details>

<details>
<summary><strong>21 · How does a cursor API know whether there is a next page without running COUNT(\*)?</strong></summary>

**Answer:** Query limit + 1 rows. If fewer come back, it is the last page and next_cursor is null. Otherwise drop the extra row and build next_cursor from it. A COUNT(\*) on a large table is a full scan, which is why offset APIs with totals get expensive.

</details>

<details>
<summary><strong>22 · Why return an encoded cursor even when the server uses offset pagination underneath?</strong></summary>

**Answer:** Clients only ever send cursor + page_size, so the implementation is hidden. The server can later move from offset to keyset (or change the key) without a breaking change.

</details>

---

**Sources:** Hello Interview, API Design core concept; Better Programming, "Understanding the Offset and Cursor Pagination"; your course lessons on cursor-based pagination, API versioning, filtering/sorting/search and "When REST doesn't fit"; articles on pagination strategies, HTTP conditional requests, and rate limiting vs throttling vs quotas; Building Microservices ch. 4 (tolerant reader, semantic versioning, coexisting endpoints, expand and contract); DDIA ch. 4 (compatibility for REST and RPC, API versioning approaches).
