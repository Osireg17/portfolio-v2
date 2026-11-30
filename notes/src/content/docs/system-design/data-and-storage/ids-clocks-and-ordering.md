---
title: IDs, Clocks and Ordering
description: Generating unique IDs across shards (UUID, offsets, range handlers, Snowflake), why wall clocks cannot order events, Lamport and vector clocks, hybrid logical clocks and TrueTime.
sidebar:
  order: 11
---

:::note[Key points]
- Distributed systems need **unique IDs** that do not collide across shards, ideally 64-bit and roughly time-ordered.
- Options: **UUID** (no coordination; 128-bit; random so poor index locality), **DB auto-increment with offsets** (simple; reconfiguring is hard), **ticket server / range handler** (hand out blocks of IDs), **Snowflake** (timestamp + worker ID + sequence in 64 bits).
- Wall clocks drift and jump, so they cannot order events across machines.
- **Lamport clocks:** if A happened before B then L(A) < L(B), but not the reverse; gives a total order with tie-breaks, not causality.
- **Vector clocks:** detect happened-before vs concurrent; grow with the number of nodes.
- **TrueTime** (Spanner): bounded clock uncertainty plus commit-wait gives external consistency; needs GPS and atomic clocks.
:::

## What is it

Distributed systems need **unique IDs** that do not collide across shards, ideally 64-bit and roughly time-ordered. They also need a way to **order events** when machines disagree about the time, using logical clocks (Lamport and vector clocks) or bounded-uncertainty clocks (TrueTime).

## How does it work

The sections below cover why unique IDs matter, the main ways to generate them (UUID, auto-increment with offsets, ticket server, Snowflake), why wall clocks cannot order events, logical clocks, TrueTime and how to choose.

## 1. Why unique IDs?

- Distinguish events and entities (posts, comments, transactions).
- Primary keys across shards: separate auto-increment counters collide.
- Tracing: a request ID carried through every service lets you correlate logs (Facebook Canopy).

:::note[Typical requirements]
Unique, at least a billion a day, highly available, 64-bit numeric, and ideally sortable by time.
:::

## 2. Generating unique IDs

**UUID (v4)**

- 128 random bits generated locally; no coordination, no single point of failure.
- Tiny collision probability; 128 bits breaks a 64-bit requirement; <mark>random values scatter B-tree inserts (poor locality)</mark>. UUIDv7 and ULID put a timestamp first to fix ordering.

<iframe class="viz" src="/notes/viz/ids-clocks-and-ordering/uuid-layout-diagram.html" title="The layout of a UUID version 4" loading="lazy"></iframe>

**Database auto-increment with offsets**

- With k servers, server i issues i, i+k, i+2k... (three servers: 1,4,7 / 2,5,8 / 3,6,9).
- Simple and 64-bit. Changing the number of servers risks overlaps; IDs are not time-ordered across servers.

<iframe class="viz" src="/notes/viz/ids-clocks-and-ordering/auto-increment-offsets-diagram.html" title="Three database servers issuing disjoint ID sequences" loading="lazy"></iframe>

**Ticket server / range handler**

- A central service durably hands out non-overlapping **ranges** (e.g. 1,000 IDs) to each worker, which issues them locally.
- Unique, 64-bit, rarely contacted. If it is down, workers keep issuing from their current range; exhausted workers wait. Replicate it with failover. Flickr used ticket servers.

<iframe class="viz" src="/notes/viz/ids-clocks-and-ordering/range-handler-diagram.html" title="A range handler giving each worker a block of IDs" loading="lazy"></iframe>

**Twitter Snowflake (SDI ch. 7)**

| Bits | Field | Notes |
| --- | --- | --- |
| 1 | Sign | Always 0 |
| 41 | Timestamp (ms since custom epoch) | about 69 years |
| 10 | Worker ID (datacenter + machine) | 1,024 workers |
| 12 | Sequence | 4,096 IDs per ms per worker |

- Generated locally, roughly time-sortable, compact.

:::caution[Catch]
Snowflake depends on clocks. If a clock moves backwards, refuse to issue IDs until it catches up. Worker IDs must be assigned uniquely (ZooKeeper).
:::

<iframe class="viz" src="/notes/viz/ids-clocks-and-ordering/snowflake-steps.html" title="Snowflake IDs, step by step" loading="lazy"></iframe>

| Approach | Unique | Coordination | 64-bit | Time-ordered |
| --- | --- | --- | --- | --- |
| UUIDv4 | Probabilistically | None | No | No |
| Auto-increment offsets | Yes (fixed servers) | Config | Yes | Per server only |
| Range handler | Yes | Occasional | Yes | Roughly |
| Snowflake | Yes | Worker ID assignment | Yes | Roughly (clock-dependent) |

## 3. Why clocks cannot order events

> Machines never agree exactly on the time, so a timestamp from one machine cannot be trusted to order it against another.

- **Time-of-day clocks** drift and are corrected by NTP, which can jump them backwards. Machines disagree by milliseconds or more.
- **Monotonic clocks** only move forward; <mark>use them to measure durations and timeouts on one machine, never to compare across machines.</mark>

:::caution[Catch]
Last-write-wins with timestamps can silently drop the later write if its clock was behind (DDIA ch. 8).
:::

<iframe class="viz" src="/notes/viz/ids-clocks-and-ordering/clock-skew-lww-steps.html" title="Why last-write-wins with timestamps loses writes" loading="lazy"></iframe>

- Timestamp + server ID IDs can collide within one millisecond and give only weak ordering.

## 4. Logical clocks

> **Happened-before:** A → B if A came first on the same node, or A is sending a message B receives, or by transitivity. Otherwise A and B are **concurrent**.

**Lamport timestamps**

- Each node keeps a counter; increment before each event and send it with messages; on receive, set counter = max(local, received) + 1.
- <mark>If A → B then L(A) < L(B). The reverse does not hold: a smaller number does not prove causation.</mark>
- Adding node ID as a tie-break gives a total order consistent with causality, useful for ordering, but you cannot tell concurrent events apart.

**Vector clocks / version vectors**

- Each node keeps a vector of counters, one per node; increment your own on each event; merge with element-wise max on receive.
- <mark>Compare: if every entry of A ≤ B (and one is less), A happened before B; if neither dominates, they are concurrent.</mark>
- Used to detect conflicting writes (Dynamo, Riak). Size grows with the number of nodes; truncate old entries.

<iframe class="viz" src="/notes/viz/ids-clocks-and-ordering/lamport-vector-steps.html" title="Lamport and vector clocks, step by step" loading="lazy"></iframe>

**Hybrid logical clocks (HLC):** combine physical time with a logical counter so timestamps stay close to wall time but respect causality (CockroachDB, YugabyteDB).

## 5. TrueTime

- Google Spanner's API returns an interval [earliest, latest] guaranteed to contain the real time, using GPS and atomic clocks (uncertainty about 1 to 7 ms).
- If two intervals do not overlap, their order is certain.

:::note
Spanner **waits out the uncertainty** before committing (commit-wait), giving external consistency: if T1 commits before T2 starts, T1's timestamp is smaller.
:::

<iframe class="viz" src="/notes/viz/ids-clocks-and-ordering/truetime-intervals-diagram.html" title="TrueTime intervals: overlapping versus non-overlapping" loading="lazy"></iframe>

- TrueTime is not itself an ID generator; Grokking's variant packs earliest time, uncertainty, worker ID and sequence into 64 bits.

## 6. Choosing

| Need | Choose |
| --- | --- |
| Compact, unique, roughly time-sorted IDs at scale | **Snowflake** |
| Unique compact IDs, ordering unimportant | **Range handler** |
| No coordination at all, size does not matter | **UUID** (v7 for index locality) |
| Detect concurrent updates | **Version vectors** |
| Total order of operations | Single leader or consensus log, or Lamport timestamps |
| Externally consistent global transactions | Spanner-style TrueTime or HLC databases |

## Why do we use it

- **Separate auto-increment counters on each shard collide,** so primary keys across shards need a scheme that keeps them disjoint.
- **Request IDs** carried through every service let you correlate logs and trace a request (Facebook Canopy).
- **Wall clocks cannot order events across machines.** They drift and NTP can jump them backwards, so last-write-wins with timestamps can silently drop the later write.
- **Lamport timestamps** give a total order consistent with causality. **Vector clocks** also tell you whether two events are concurrent. **TrueTime** bounds the clock uncertainty and waits it out, giving external consistency.

## When do we use it

- **Compact, unique, roughly time-sorted IDs at scale:** Snowflake.
- **Unique compact IDs where ordering does not matter:** a range handler (ticket server).
- **No coordination at all and size does not matter:** UUID (v7 or ULID for index locality).
- **Detecting concurrent updates:** version vectors.
- **A total order of operations:** a single leader or a consensus log, or Lamport timestamps.
- **Externally consistent global transactions:** Spanner-style TrueTime, or hybrid logical clocks (CockroachDB, YugabyteDB).
- **Measuring a duration or timeout on one machine:** the monotonic clock, never the time-of-day clock.

## Where do we use it

- **Snowflake** at Twitter (SDI ch. 7), **ticket servers** at Flickr, **version vectors** in Dynamo and Riak, **TrueTime** in Spanner, **hybrid logical clocks** in CockroachDB and YugabyteDB.
- **Interview designs:** a unique ID generator, a URL shortener (counter or range handler, then base62), and chat or feeds (time-ordered message IDs).
- **Anywhere you would say "order by timestamp" across machines:** mention clock skew and how you handle it.

## Example

**A unique ID generator with Snowflake.** Each ID is 64 bits: 1 sign bit, 41 bits of milliseconds since a custom epoch, 10 bits of worker ID and 12 bits of sequence. Each worker generates IDs locally, up to 4,096 per millisecond, and the IDs are roughly sortable by time. If a server's clock moves backwards, the generator refuses to issue IDs until its clock passes the last timestamp it used, and worker IDs must be assigned uniquely (for example by ZooKeeper).

**A URL shortener.** Get a unique number from a counter, a range handler or Snowflake, then base62-encode it. Seven characters give about 3.5 trillion codes. Hashing the URL risks collisions and needs a check.

**A chat.** Time-ordered message IDs let you sort and paginate by ID, with no need to trust each machine's clock for ordering.

## 7. Where it shows up in interviews

- **Unique ID generator** (SDI ch. 7): Snowflake.
- **URL shortener:** counter or range handler, then base62 encode (7 chars of base62 ≈ 3.5 trillion IDs).
- **Chat / feeds:** time-ordered message IDs so you can sort and paginate by ID.

:::tip[Say it in the interview]
Anywhere you would say "order by timestamp" across machines, mention clock skew and how you handle it.
:::

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · Why can't every shard just use its own auto-increment?</strong></summary>

**Answer:** Each shard would issue the same numbers. You need disjoint ranges (offsets or allocated blocks) or a different scheme.

</details>

<details><summary><strong>02 · What are the drawbacks of UUIDv4 as a primary key?</strong></summary>

**Answer:** 128 bits (too big for a 64-bit requirement and larger indexes), not time-ordered, and random values scatter inserts across the B-tree.

</details>

<details><summary><strong>03 · Describe the Snowflake bit layout.</strong></summary>

**Answer:** 1 sign bit, 41 bits of milliseconds since a custom epoch, 10 bits of worker ID, 12 bits of sequence, allowing 4,096 IDs per millisecond per worker.

</details>

<details><summary><strong>04 · What happens to Snowflake if a server's clock moves backwards?</strong></summary>

**Answer:** It could issue duplicate or out-of-order IDs, so the generator refuses to issue IDs until its clock passes the last timestamp it used.

</details>

<details><summary><strong>05 · How does a range handler avoid contacting a central service per ID, and what happens if it goes down?</strong></summary>

**Answer:** Workers get blocks of IDs and issue them locally. If the handler is down, workers keep issuing from their current block; only those that run out must wait.

</details>

<details><summary><strong>06 · What does a Lamport timestamp guarantee, and what does it not?</strong></summary>

**Answer:** If A happened before B, L(A) < L(B). A smaller timestamp does not prove A happened before B; concurrent events cannot be identified.

</details>

<details><summary><strong>07 · How do you tell from two vector clocks whether events are concurrent?</strong></summary>

**Answer:** If neither vector is less than or equal to the other in every position (each is ahead somewhere), the events are concurrent.

</details>

<details><summary><strong>08 · Which clock should you use to measure a request timeout, and why?</strong></summary>

**Answer:** The monotonic clock: it never jumps backwards with NTP corrections, unlike the time-of-day clock.

</details>

<details><summary><strong>09 · How does Spanner use TrueTime to order transactions?</strong></summary>

**Answer:** TrueTime gives a time interval with bounded uncertainty; Spanner assigns a commit timestamp and waits until the uncertainty has passed before making the commit visible, so later transactions always get larger timestamps.

</details>

<details><summary><strong>10 · For a URL shortener, how do you generate short codes?</strong></summary>

**Answer:** Get a unique number from a counter, range handler or Snowflake and base62-encode it; 7 characters give about 3.5 trillion codes. Hashing the URL risks collisions and needs a check.

</details>

---

**Sources:** your Sequencer notes; System Design Interview vol 1, ch. 7 (unique ID generator) and ch. 8 (URL shortener); DDIA ch. 8 (unreliable clocks) and ch. 9 (ordering, Lamport timestamps).
