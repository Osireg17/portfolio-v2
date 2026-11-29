---
title: Leaderless Replication and Quorums
description: Dynamo-style replication with no leader, tunable n, w and r quorums, how replicas catch up, concurrent writes with version vectors, and why quorums are not strong consistency.
sidebar:
  order: 5
---

:::note[Key points]
- No leader: the client (or a coordinator) sends every write and read to all n replicas and waits for w or r of them to answer.
- If w + r > n, the set you wrote to and the set you read from overlap, so a read normally sees the latest successful write.
- Replicas that missed writes catch up through **read repair** (fix on read), **hinted handoff** (replay missed writes) and **anti-entropy with Merkle trees** (background comparison).
- Concurrent writes to the same key are normal. Detect them with **version vectors**; last write wins is simpler but silently loses data.
- Quorums are not the same as strong consistency. Sloppy quorums, last write wins and timing races all break it.
:::

## What is it

**Leaderless (Dynamo-style) replication** has no leader. The client, or a coordinator, sends every write and read to all **n** replicas of a key and waits for **w** of them to confirm a write or **r** of them to answer a read. If w + r > n, the nodes you wrote to and the nodes you read from overlap, so a read normally sees the latest successful write.

## How does it work

The sections below cover why go leaderless, quorum reads and writes, how replicas catch up (read repair, hinted handoff, Merkle trees), gossip, concurrent writes and version vectors, why quorums are not strong consistency, multi-datacenter use and measuring staleness.

## 1. Why go leaderless?

- <mark>In leader-based replication every write goes through one node. If the leader fails you need failover, and writes stop until a new leader is chosen.</mark>
- Leaderless (Dynamo-style) replication removes the leader. Any replica can accept a write.

> There is no failover because there is nothing to fail over from: if one replica is down, the others still accept writes.

**Used by:** Amazon Dynamo (the original paper), Cassandra, Riak, Voldemort, ScyllaDB.

| Good fit | Poor fit |
| --- | --- |
| High write availability, low latency, multi-datacenter, tolerates occasionally stale reads | Uniqueness constraints, compare-and-set or strict ordering |
| Shopping carts, user activity, messages, time series | Bank balances, seat booking, usernames (need consensus or a single leader) |

## 2. Quorum reads and writes

**The three numbers**

- **n**: replicas that store each key (the replication factor)
- **w**: replicas that must confirm a write before it counts as successful
- **r**: replicas that must answer a read

> Requests always go to all n replicas in parallel. w and r only decide how many answers you **wait for**.

:::tip[Why w + r > n works]
If w nodes hold the new value and you read from r nodes, the two sets must share at least one node. That node returns the new value, and version numbers tell the client which answer is newest.
:::

| Setting (n = 3) | Effect | Tolerates |
| --- | --- | --- |
| w = 2, r = 2 | Common default; reads and writes balanced | 1 node down for both |
| w = 3, r = 1 | Fast reads; one dead node blocks all writes | Reads: 2 down. Writes: none |
| w = 1, r = 3 | Fast writes; one dead node blocks all reads | Writes: 2 down. Reads: none |
| w = 1, r = 1 | Lowest latency, highest availability; stale reads likely | 2 down, but no overlap guarantee |

<iframe class="viz" src="/notes/viz/leaderless-replication-and-quorums/quorum-write-diagram.html" title="How a write works with five replicas" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/leaderless-replication-and-quorums/quorum-steps.html" title="Quorum reads and writes: choose w and r, fail replicas, see whether a read is guaranteed to see the latest write" loading="lazy"></iframe>

- With n = 5, w = r = 3 you can lose two nodes.
- The usual rule is n odd and w = r = majority. <mark>Quorums do not have to be majorities; they only have to overlap.</mark>
- If fewer than w (or r) replicas respond, the write (or read) returns an error. Crashed, slow, full disk or cut off by the network: all count as no answer.

**Partitioning:** a cluster can have far more than n nodes. Each key lives on n of them, chosen by walking clockwise round the consistent hashing ring (the key's **preference list**). See Partitioning and Consistent Hashing.

How get() and put() flow through the coordinator and the preference list:

<iframe class="viz" src="/notes/viz/leaderless-replication-and-quorums/quorum-ring-diagram.html" title="A key on a consistent-hashing ring with n = 3, w = 2" loading="lazy"></iframe>

## 3. Catching up replicas that missed writes

> A replica that was down comes back without the writes it missed. Three mechanisms fix this, each for a different situation.

**Read repair**

- The coordinator reads from several replicas, sees one returned an older version, and writes the newer value back to it.
- Cheap and immediate for keys that are read often.
- Keys that are rarely read are never repaired this way, so on its own it leaves cold data under-replicated.
- Can be blocking (repair before returning, stronger guarantees, slower) or background.

**Sloppy quorum and hinted handoff**

- Problem: a network fault cuts the client off from the key's usual replicas, so a strict quorum cannot be reached.
- **Sloppy quorum:** accept the write on any w healthy nodes, even ones outside the key's n home nodes.
- **<mark>Hinted handoff:</mark>** <mark>the stand-in node stores the write with a hint saying which node it belongs to, and forwards it when that node returns.</mark>

> DDIA's analogy: locked out of your house, you sleep on the neighbour's sofa, then go home when you find your keys.

:::caution[Trade-off]
Much better write availability, but **w + r > n no longer guarantees the read sees the write**, because the write may be sitting on nodes outside the home set. A sloppy quorum guarantees durability (stored on w nodes somewhere), not consistency.
:::

- Riak enables it by default; Cassandra and Voldemort disable it by default.
- Hints can expire or be lost, so this handles **temporary** failures only.

**Try it:** fail B, write key K, then recover B.

*Interactive (not migrated): the original Notion page embeds a hinted-handoff demo where you fail node B, write key K, then recover B and see the stand-in node forward the hint.*

**Anti-entropy with Merkle trees**

- A background process compares replicas and copies missing data. Unlike a leader's replication log, it copies in no particular order and can lag well behind.
- Comparing every key across the network would be too slow, so each replica builds a **Merkle tree**: hash the keys in each range (bucket), then hash pairs of hashes up to a single root.
- Compare roots. Equal roots mean equal data. Different roots mean walk down, comparing children, until you find the ranges that differ, then sync only those.
- Work done is proportional to how much differs, not to how much data there is.
- Handles **permanent** failures and long outages.

:::caution[Watch deletes]
Deletes are stored as **tombstones**. If a tombstone is purged before every replica has seen it, a stale replica can bring the deleted data back.
:::

**Try it:** change a key range, compare, then repair.

*Interactive (not migrated): the original Notion page embeds a Merkle-tree demo where you change a key range, compare the trees and repair only the differing range.*

| Situation | Mechanism | Memory hook |
| --- | --- | --- |
| Node briefly misses writes | Hinted handoff | Save and replay |
| Hot key is stale on one replica | Read repair | Fix on read |
| Many keys may have diverged | Merkle-tree anti-entropy | Compare and sync |
| Who is up or down? | Gossip plus a failure detector | Spread the news |

## 4. Knowing who is alive: gossip

There is no central coordinator, so nodes learn about membership by gossip.

- Each node keeps a heartbeat counter and a membership list.
- Periodically it sends its list to a few random nodes, which pass it on. Information spreads to the whole cluster in a few rounds.
- If a node's heartbeat has not increased for a set period, others mark it as suspected down.
- <mark>Gossip spreads information; a **failure detector** decides when to suspect a node. A missed heartbeat might just be a slow network.</mark>

**Try it:** advance the rounds and take D offline.

*Interactive (not migrated): the original Notion page embeds a gossip demo where you advance rounds and take node D offline to see the news spread.*

## 5. Concurrent writes and conflict resolution

Even with strict quorums, two clients can write the same key at the same time and the writes can arrive at replicas in different orders. Conflicts also appear after read repair and hinted handoff. Replicas must converge on the same value.

**Last write wins (LWW)**

- <mark>Attach a timestamp to each write and keep the highest.</mark>
- Simple and always converges. Cassandra uses it.
- <mark>Silently drops data:</mark> of several concurrent writes only one survives, and the others are reported as successful but lost.
- Relies on clocks, and clock skew means a write that happened later can carry an earlier timestamp and be discarded.
- Safe only if each key is written once and then never changed (for example, use a UUID as the key).

**Happens-before vs concurrent**

- A happened before B if B knew about A or built on it.
- A and B are **concurrent** if neither knew about the other.

> Concurrency is about knowledge, not exact time.

**Version numbers and version vectors**

- Single replica: the server keeps a version number per key. A client must read before writing and send back the version it read. The server overwrites everything at or below that version and keeps anything higher, because those values are concurrent.
- Multiple replicas: keep a version per replica per key. The collection is a **version vector** (often called a vector clock).
- Compare two vectors: if one is greater than or equal in every position, it is newer and replaces the other. If each is ahead in a different position, they are concurrent and both are kept as **siblings**.
- Example from your old notes: versions [A:2, B:1] and [A:2, C:1] conflict. After the client merges them and writes back, the new version is [A:3, B:1, C:1].

<iframe class="viz" src="/notes/viz/leaderless-replication-and-quorums/version-vector-timeline-diagram.html" title="A timeline of versions of one key with version vectors" loading="lazy"></iframe>

**Try it:** compare two vector clocks and see whether they conflict.

<iframe class="viz" src="/notes/viz/leaderless-replication-and-quorums/version-vectors-steps.html" title="Version vectors: walk the E1 to E5 example and compare two vector clocks" loading="lazy"></iframe>

- Merging siblings is the application's job. A union works for adding to a shopping cart, but a removed item can come back unless removals are recorded as tombstones. **CRDTs** (data types that merge automatically) avoid writing merge code yourself.
- Vectors grow with the number of writers, so systems truncate old entries.

## 6. Why quorums are not strong consistency

:::danger
It is tempting to say w + r > n gives strong consistency. In practice there are edge cases where stale values come back:
:::

- **Sloppy quorums** break the overlap.
- **LWW** with concurrent writes loses one of them, and clock skew can drop a later write.
- A write concurrent with a read may be on only some replicas, so the read may return either value.
- <mark>A write that succeeded on fewer than w nodes is reported as failed but is **not rolled back** where it did succeed, so later reads may or may not see it.</mark>
- If a node holding the new value fails and is restored from a stale replica, fewer than w nodes now hold it.
- **Timing race:** with n = 3, w = 3, a writer is mid-write. Client A reads two nodes and sees the new value. Client B starts after A finishes, reads a different two nodes and sees the old value. The quorum condition holds but the result is not linearisable.

Quorum reads can be made linearisable by doing read repair synchronously before returning and by having writers read a quorum's latest state first, at a performance cost. Even then you cannot build compare-and-set this way. That needs consensus (see Consensus and Coordination).

:::tip[Say it in the interview]
Leaderless stores are **eventually consistent with tunable consistency**, not strongly consistent.
:::

## 7. Multiple datacenters

Leaderless replication suits multiple datacenters because it already tolerates concurrent writes, slow links and partitions.

- **Cassandra:** n counts replicas across all datacenters, and you set how many live in each. Clients wait only for a quorum in their local datacenter (LOCAL_QUORUM); cross-datacenter writes complete in the background.
- **Riak:** n is per datacenter, and datacenters replicate to each other asynchronously, much like multi-leader replication.

## 8. Measuring "eventual"

- In leader-based replication you can measure lag from the replication log position.
- Leaderless systems have no fixed write order, so staleness is harder to measure.
- Read repair alone gives no bound on how stale a rarely read value is.

> Treat staleness as a metric to monitor, not an assumption.

## Why do we use it

- **No failover.** Any replica can accept a write, so when one is down the others still do. There is no special node whose loss stops writes.
- **High write availability and low latency**, including across datacenters, because it already tolerates concurrent writes, slow links and partitions.
- **Tunable consistency:** you choose w and r to trade read speed, write speed and fault tolerance.
- **The cost:** stale reads are possible, concurrent writes must be resolved, and it is not strongly consistent.

## When do we use it

- **Good fit:** high write availability, low latency, multi-datacenter, and workloads that tolerate occasionally stale reads. Examples: shopping carts, user activity, messages, time series.
- **Poor fit:** uniqueness constraints, compare-and-set or strict ordering. Examples: bank balances, seat booking, usernames. These need consensus or a single leader.
- **Choosing w and r (n = 3):** w = 2, r = 2 is the balanced default. w = 3, r = 1 favours reads, but one dead node blocks every write. w = 1, r = 3 favours writes, but one dead node blocks every read.
- **Which repair mechanism:** hinted handoff for a node that briefly missed writes, read repair for hot keys, Merkle-tree anti-entropy when many keys may have diverged.

## Where do we use it

- **Systems:** Amazon Dynamo (the original paper), Cassandra, Riak, Voldemort and ScyllaDB.
- **Interview designs:** key-value store (consistent hashing, n/w/r, sloppy quorum, hinted handoff, Merkle trees, gossip, vector clocks), chat history, news feed and activity logs, and shopping carts.
- **Multiple datacenters:** Cassandra waits only for a local quorum (LOCAL_QUORUM) and completes remote copies in the background.

## Example

**A shopping cart (the original Dynamo use case).** With n = 3 and w = r = 2, a cart write succeeds as long as two replicas confirm, so one node being down does not stop customers adding items. If a phone and a laptop add different items at the same time, neither write knew about the other, so their version vectors are concurrent and both versions are kept as siblings. On the next read the application merges them by union, and removals are recorded as tombstones so a removed item does not come back.

If a node was offline, hinted handoff replays the writes a stand-in node held for it, read repair fixes keys as they are read, and Merkle-tree anti-entropy catches anything else in the background.

**Where it would be wrong:** a payments ledger. You need ordered, non-lost updates and conditions like "balance must not go negative", and last write wins can silently lose a write.

## 9. Where it shows up in interviews

- **Design a key-value store** (SDI vol 1, ch. 6): consistent hashing, n/w/r, sloppy quorum, hinted handoff, Merkle trees, gossip, vector clocks. This is the whole page in one question.
- **WhatsApp / chat history, news feed, activity logs:** Cassandra-style storage chosen for write throughput and availability. Be ready to say what consistency you get.
- **Shopping cart:** the original Dynamo use case. Siblings merged by union, with tombstones for removals.
- **When to reject it:** payments, inventory, bookings and anything needing uniqueness. Say why: no compare-and-set, LWW loses writes.

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · Why does leaderless replication not need failover?</strong></summary>

**Answer:** Every replica can accept writes, so when one is down the client simply gets acknowledgements from the others. There is no special node whose loss stops writes.

</details>

<details><summary><strong>02 · Explain why w + r > n means a read should see the latest write.</strong></summary>

**Answer:** The w nodes that acknowledged the write and the r nodes you read from must overlap in at least one node, so at least one answer carries the new value. Version numbers tell the client which answer is newest.

</details>

<details><summary><strong>03 · With n = 3, what does w = 3, r = 1 optimise for, and what does it cost?</strong></summary>

**Answer:** Fast reads, since one replica is enough. But one unavailable node makes every write fail, because all three must acknowledge.

</details>

<details><summary><strong>04 · A replica was offline for an hour. Which mechanisms bring it back up to date, and which keys would each one miss?</strong></summary>

**Answer:** Hinted handoff replays writes that stand-in nodes held for it, but hints can expire. Read repair fixes keys as they are read, so cold keys are missed. Merkle-tree anti-entropy compares ranges in the background and catches everything else.

</details>

<details><summary><strong>05 · Why does a sloppy quorum weaken the w + r > n guarantee?</strong></summary>

**Answer:** The write may land on nodes outside the key's n home replicas, so a read from the home replicas may not overlap with it until hinted handoff completes. It guarantees the data is stored on w nodes somewhere, not that a read will see it.

</details>

<details><summary><strong>06 · How do two replicas use Merkle trees to find differences without sending all their data?</strong></summary>

**Answer:** Each builds a tree of hashes over key ranges. They compare root hashes, then walk down only the branches whose hashes differ until they reach the mismatched ranges, and sync just those. Cost scales with the differences, not the data size.

</details>

<details><summary><strong>07 · What goes wrong if tombstones are purged too early?</strong></summary>

**Answer:** A replica that never saw the delete still holds the old value. During repair it looks like a missing write on the other replicas, so the deleted data is copied back.

</details>

<details><summary><strong>08 · Cassandra uses last write wins. What are the two ways this loses data?</strong></summary>

**Answer:** Of several concurrent writes only the one with the highest timestamp survives, though all were acknowledged. And with clock skew, a write that really happened later can carry an earlier timestamp and be thrown away.

</details>

<details><summary><strong>09 · When is last write wins actually safe?</strong></summary>

**Answer:** When each key is written once and never updated, for example using a UUID per write, so there are no concurrent writes to the same key to lose.

</details>

<details><summary><strong>10 · Two versions have vectors [A:2, B:1] and [A:2, C:1]. Is one newer? What happens next?</strong></summary>

**Answer:** Neither: each is ahead in a different position, so they are concurrent. Both are kept as siblings and returned on read. The client merges them and writes back with [A:3, B:1, C:1].

</details>

<details><summary><strong>11 · What does "concurrent" mean for two writes, and why is it not about time?</strong></summary>

**Answer:** Neither write knew about or built on the other. Two writes seconds apart can still be concurrent if the second client had not seen the first, and clocks cannot tell you that.

</details>

<details><summary><strong>12 · An interviewer says "we use Cassandra with QUORUM reads and writes, so we have strong consistency". How do you respond?</strong></summary>

**Answer:** Mostly up-to-date reads, but not linearisable. Concurrent writes are resolved by last write wins and can be lost, failed writes are not rolled back, and timing races can let a later reader see an older value. For uniqueness or compare-and-set you need consensus or a single leader.

</details>

<details><summary><strong>13 · You are designing a payments ledger. Would you use a Dynamo-style store? Why?</strong></summary>

**Answer:** No for the balance or ledger of record. You need ordered, non-lost updates and conditions like "balance must not go negative", which need transactions or compare-and-set. Leaderless stores lose concurrent writes under LWW and cannot do atomic compare-and-set without consensus.

</details>

<details><summary><strong>14 · What is the difference between gossip and failure detection?</strong></summary>

**Answer:** Gossip spreads membership information peer to peer with no central broadcaster. The failure detector decides when a node should be suspected, for example when its heartbeat has stopped increasing. A missed heartbeat might only mean a slow network.

</details>

<details><summary><strong>15 · How does Cassandra keep writes fast across several datacenters?</strong></summary>

**Answer:** Each write is sent to replicas in all datacenters, but the client waits only for a quorum in its local datacenter. The remote copies complete in the background, so a slow cross-datacenter link does not slow the client.

</details>

---

**Sources:** your Key-value store notes (Grokking); DDIA ch. 5 (Leaderless Replication), ch. 8 (Unreliable Clocks), ch. 9 (Linearizability and quorums); System Design Interview vol 1, ch. 6 (Design a Key-value Store).
