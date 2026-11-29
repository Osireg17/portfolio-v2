---
title: "Leader-Based Replication"
description: Single-leader and multi-leader replication, synchronous vs asynchronous, failover and split brain, replication lag and session guarantees, conflicts and CRDTs.
sidebar:
  order: 4
---

:::note[Key points]
- Replication keeps copies on several nodes for **availability**, **read scaling** and **lower latency** near users.
- **Single leader:** all writes go to one leader, which streams changes to followers. Simple and consistent on the leader; reads from followers may be stale.
- **Synchronous** replication waits for followers (durable, slower, less available); **asynchronous** does not (fast, but acknowledged writes can be lost on failover). Semi-synchronous waits for one.
- **Failover** risks: lost writes, **split brain** (two leaders), and choosing timeouts. Prevent split brain with majority election and fencing (term numbers).
- **Replication lag** causes anomalies; fix with **read-your-writes**, **monotonic reads** and **consistent prefix** guarantees.
- **Multi-leader** allows writes in several places (multi-region, offline clients) but needs conflict resolution: avoid conflicts, LWW, custom merge, version vectors or CRDTs.
- Leaderless (quorum) replication has its own page: Leaderless Replication and Quorums.
:::

## What is it

**Replication** keeps copies of the same data on several nodes. In **leader-based** replication, one node (the leader) accepts all writes and streams its changes to followers, which apply them and can serve reads. **Multi-leader** replication lets several nodes accept writes and replicate to each other.

## How does it work

The sections below cover why replicate, synchronous vs asynchronous replication, single-leader mechanics and failover, replication lag and session guarantees, multi-leader conflicts and CRDTs, and how to choose a model.

## 1. Why replicate?

- **Availability:** no single point of failure.
- **Read scaling:** spread reads across replicas.
- **Latency:** put copies near users.
- **Cost:** coordinating copies adds latency, and asynchronous copies diverge for a while.

<iframe class="viz" src="/notes/viz/leader-based-replication/replication-fanout-diagram.html" title="A leader sending its changes to replicas" loading="lazy"></iframe>

## 2. Synchronous vs asynchronous

<iframe class="viz" src="/notes/viz/leader-based-replication/replication-failover-steps.html" title="Replication, lag and failover" loading="lazy"></iframe>

**Try it:** change the acknowledgement mode, send a write, then crash the leader before or after followers catch up.

- **Synchronous:** acknowledge after followers confirm. No lost acknowledged writes on failover; slower; one slow follower blocks writes.
- **Asynchronous:** acknowledge immediately. Fast; follower reads may be stale; <mark>acknowledged writes can be lost if the leader dies first.</mark>
- **Semi-synchronous:** wait for one follower, the rest catch up later. Guarantees at least two copies.

<iframe class="viz" src="/notes/viz/leader-based-replication/sync-async-replication-diagram.html" title="Synchronous versus asynchronous replication" loading="lazy"></iframe>

## 3. Single-leader replication

> One leader takes all writes; followers apply the leader's change stream and can serve reads. Postgres, MySQL, MongoDB replica sets, Kafka partitions.

**How changes are shipped**

- **Statement-based:** replay SQL statements. Breaks on non-deterministic functions (NOW(), RAND()).
- **WAL shipping:** send the storage engine's log. Exact, but ties replicas to the same engine version, which complicates upgrades.
- **Logical (row-based):** send row-level changes. Decoupled from storage format; also feeds **change data capture**.

<iframe class="viz" src="/notes/viz/leader-based-replication/single-primary-diagram.html" title="Single-primary replication" loading="lazy"></iframe>

| Event | What happens |
| --- | --- |
| Adding a follower | Take a consistent snapshot, copy it, replay the log from the snapshot's position |
| Follower failure | It reconnects and catches up from its last log position |
| Leader failure (failover) | Detect (timeout), elect the most up-to-date follower by majority, reconfigure clients |

:::danger[What goes wrong in failover]
:::

- **Lost writes:** async writes the new leader never received are discarded. If other systems already saw them (cached IDs), you get inconsistencies (DDIA's GitHub incident reused primary keys).
- **Split brain:** two nodes both think they are leader and accept conflicting writes. Prevent with majority votes and **fencing**: a term or epoch number that increases each election; anyone seeing a higher term steps down, and storage rejects stale terms.
- **Timeout choice:** too short causes needless failovers under load; too long means longer outages.

## 4. Replication lag and session guarantees

:::caution
With async followers, reads can lag by seconds or more under load. **Eventual consistency gives no bound.**
:::

| Guarantee | Means | Without it | How to provide it |
| --- | --- | --- | --- |
| Read-your-writes | You always see your own writes | Edit profile, refresh, see old version | Read user-editable data from the leader for a while after a write, or from replicas caught up past the client's last write position |
| Monotonic reads | You never see time go backwards | A comment appears then vanishes on refresh | Pin each user to one replica (hash of user ID) |
| Consistent prefix | You see writes in the order they happened | An answer appears before its question | Write causally related data to the same partition, or track causal dependencies |
| Monotonic writes | Your writes apply in order everywhere | An old value overwrites a newer one | Single leader per key, version checks |

:::caution
**Cross-device read-your-writes is harder:** the "last write" metadata must be centralised, and devices may hit different datacenters.
:::

## 5. Multi-leader replication

Several leaders accept writes and replicate to each other.

- **Use cases:** multi-datacenter (each region writes locally), offline-capable clients (each device is a "leader": calendars, notes), collaborative editing.
- **Benefits:** local write latency; tolerates datacenter and network outages.
- **Main problem:** **write conflicts**, discovered asynchronously.

<iframe class="viz" src="/notes/viz/leader-based-replication/multi-primary-diagram.html" title="Multi-primary replication" loading="lazy"></iframe>

**Conflict handling**

- **Avoid them:** route all writes for a record to one "home" leader (e.g. the user's region). <mark>The simplest and most common.</mark>
- **Last write wins:** keep the highest timestamp. Silently drops writes and depends on clocks.
- **Custom merge logic:** on write or on read (the app sees all versions).
- **Version vectors:** detect true concurrency and keep siblings for the app to merge.
- **CRDTs:** data types that merge automatically.

<iframe class="viz" src="/notes/viz/leader-based-replication/write-conflict-diagram.html" title="A write conflict between two leaders" loading="lazy"></iframe>

**CRDTs (conflict-free replicated data types)**

- **G-Counter:** each node increments only its own slot; merge takes the per-slot max; value is the sum. [1,0,0] merged with [0,0,1] = [1,0,1], value 2.
- **PN-Counter:** one G-Counter for increments, one for decrements.
- **G-Set, 2P-Set, OR-Set, LWW-Register.**
- Uses: like counters, carts, collaborative editing, Redis Enterprise active-active.

**Topologies**

- Circular and star topologies break if one node fails.
- All-to-all is more robust but can deliver causally related writes out of order (fix with version vectors).

## 6. Choosing

| Model | Pick when | Watch for |
| --- | --- | --- |
| Single leader | Most applications; read-heavy; need a clear source of truth | Failover, replication lag, write bottleneck on one node |
| Multi-leader | Multi-region writes, offline clients | Conflict resolution |
| Leaderless | High write availability, tolerate stale reads | Quorum edge cases, LWW data loss |
| Consensus (Raft/Paxos) | Need linearisable operations: locks, leader election, uniqueness | Majority needed; higher latency |

## Why do we use it

- **Availability:** no single point of failure. If the leader dies, a follower takes over.
- **Read scaling:** spread reads across followers.
- **Latency:** put copies near users.
- **Why one leader:** a single source of truth, so writes are ordered and cannot conflict. The cost is failover, replication lag and a write bottleneck on one node.
- **Why multi-leader:** writes stay local to each region or device, and it tolerates datacenter and network outages. The cost is write conflicts, found asynchronously.
- **Why sync vs async:** synchronous never loses an acknowledged write but is slower and blocks if a follower is slow. Asynchronous is fast but can lose acknowledged writes if the leader fails first.

## When do we use it

- **Single leader:** most applications, read-heavy workloads, and anywhere you need a clear source of truth.
- **Multi-leader:** multi-region writes, offline-capable clients (calendars, notes) and collaborative editing.
- **Semi-synchronous** (wait for one follower): the usual compromise, guaranteeing at least two copies.
- **Session guarantees** (read-your-writes, monotonic reads, consistent prefix): whenever users read soon after writing and followers may lag.
- **Something else:** leaderless when you need high write availability and can tolerate stale reads; consensus (Raft or Paxos) when you need linearisable operations such as locks or uniqueness.

## Where do we use it

- **Single leader:** Postgres, MySQL, MongoDB replica sets and Kafka partitions.
- **Multi-leader:** multi-datacenter deployments (each region writes locally), offline clients where each device acts as a leader, and collaborative editing.
- **CRDTs:** like counters, carts, collaborative editing and Redis Enterprise active-active.
- **Logical replication** also feeds change data capture into search indexes and warehouses.

## Example

**A social app on one region.** Followers serve the feed and the leader takes writes. After a user edits their profile, their own profile reads go to the leader for a while, so they never see the old version (read-your-writes). Each user's feed reads are pinned to one follower by hashing the user ID, so a comment never appears and then vanishes (monotonic reads).

If the leader dies, the nodes detect it by timeout and elect the most up-to-date follower by majority vote. Each election has a higher term number, so the old leader is fenced off if it comes back (no split brain). With asynchronous replication, writes the new leader never received are lost, which is why the timeout and the replication mode are design decisions.

**The same app across regions.** Each user is routed to a home region for writes, which avoids conflicts without any merge logic.

## 7. Where it shows up in interviews

:::tip[Say it in the interview]
"Read replicas for the feed, leader for writes, and the user's own profile reads go to the leader for read-your-writes."
:::

- "What happens if the primary dies?" Failover, possible lost writes with async replication, fencing.
- Multi-region: home-region routing per user to avoid conflicts, or CRDTs for counters.

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · What does asynchronous replication risk that synchronous does not?</strong></summary>

**Answer:** Losing writes that were acknowledged to the client but had not reached any follower when the leader failed.

</details>

<details>
<summary><strong>02 · Why not make every follower synchronous?</strong></summary>

**Answer:** Every write would wait for the slowest follower, and any follower outage would block all writes. Semi-synchronous (one sync follower) is the usual compromise.

</details>

<details>
<summary><strong>03 · What is split brain and how do you prevent it?</strong></summary>

**Answer:** Two nodes both believe they are leader and accept conflicting writes. Require a majority vote to become leader and fence stale leaders with an increasing term number that storage and peers check.

</details>

<details>
<summary><strong>04 · Why is statement-based replication fragile?</strong></summary>

**Answer:** Non-deterministic statements (NOW(), RAND(), auto-increment with concurrency) can produce different results on each replica.

</details>

<details>
<summary><strong>05 · A user posts a comment, refreshes, and it is missing. Then it appears, then disappears again. Which two guarantees are missing?</strong></summary>

**Answer:** Read-your-writes (missing own comment) and monotonic reads (it appears then vanishes as reads hit replicas with different lag).

</details>

<details>
<summary><strong>06 · How do you provide monotonic reads cheaply?</strong></summary>

**Answer:** Route each user's reads to the same replica, for example by hashing the user ID, rerouting only if that replica fails.

</details>

<details>
<summary><strong>07 · Give two good use cases for multi-leader replication.</strong></summary>

**Answer:** Multi-datacenter deployments where each region writes locally, and offline-capable apps where each device acts as a leader and syncs later.

</details>

<details>
<summary><strong>08 · What is the simplest way to deal with multi-leader conflicts?</strong></summary>

**Answer:** Avoid them: route all writes for a given record (or user) to one home leader, so concurrent writes to the same record cannot happen in two places.

</details>

<details>
<summary><strong>09 · How does a G-Counter merge, and why does it never conflict?</strong></summary>

**Answer:** Each node only increments its own slot, and merge takes the maximum per slot. Max is commutative, associative and idempotent, so any merge order gives the same result.

</details>

<details>
<summary><strong>10 · Why is WAL shipping awkward during database upgrades?</strong></summary>

**Answer:** The log describes storage-engine bytes, so leader and followers usually need the same version, which prevents zero-downtime rolling upgrades. Logical replication avoids this.

</details>

---

**Sources:** your Databases (Data Replication) and Introduction (fault tolerance) notes; DDIA ch. 5; Database Internals ch. 11 (via your notes).
