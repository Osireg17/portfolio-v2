---
title: Consistency, Failure Models and CAP
description: Consistency models from eventual to linearisable, CAP and PACELC, failure models, why failure detection is hard, and the fallacies of distributed computing.
sidebar:
  order: 3
---

:::note[Key points]
- A **consistency model** is a contract: what a read may return given the writes that happened. Stronger models are easier to program against and cost more latency and availability.
- From strongest to weakest: **linearisable** (behaves like one copy), **sequential**, **causal** (cause before effect), **eventual** (replicas converge if writes stop). Session guarantees such as read-your-writes sit in between.
- **CAP:** when the network partitions, a node either refuses requests (CP) or answers with possibly stale data (AP). Partitions cannot be opted out of.
- **PACELC:** if Partitioned, choose Availability or Consistency; Else, choose Latency or Consistency. The latency cost applies every day, not just during partitions.
- **Failure models**, easiest to hardest: fail-stop, crash, omission, timing, Byzantine. Most databases assume crash faults.
- The network is not reliable, latency is not zero and clocks are not synchronised. Design for that.
:::

## 1. What "consistency" means (four different things)

> The word is overloaded. Always say which one you mean.

- **ACID consistency:** the application's invariants hold (balances never negative). The database only helps; the application defines it.
- **CAP consistency:** linearisability, every read sees the latest write as if there were one copy.
- **Replica convergence (eventual consistency):** replicas end up the same once writes stop.
- **Consistent hashing:** nothing to do with any of the above; it is a partitioning technique.

## 2. The spectrum of consistency models

<iframe class="viz" src="/notes/viz/consistency-failure-models-cap/consistency-spectrum-steps.html" title="The consistency spectrum" loading="lazy"></iframe>

*Interactive: a spectrum of consistency models, weakest on the left and strongest on the right: eventual consistency, causal consistency, sequential consistency, then strict consistency (linearisability). Guarantees get stronger as you move right. Only linearisability forbids a stale read after a write completes; causal, sequential and linearisable all forbid seeing a reply before the comment it answers.*

| Model | Guarantee | Cost | Example use |
| --- | --- | --- | --- |
| Linearisable (strict) | Once a write completes, every later read sees it; operations appear in real-time order | Coordination on every operation; unavailable during partitions | Leader election, locks, uniqueness checks, password change |
| Sequential | All nodes see operations in the same order, and each client's own order is kept, but not tied to real time | Still needs agreement on a global order | Rarely named in interviews |
| Causal | If A could have caused B, everyone sees A before B; unrelated writes may appear in any order | Track dependencies (version vectors); stays available in partitions | Comment then reply, message threads |
| Eventual | If writes stop, replicas converge; no ordering promise meanwhile | Cheapest and most available | DNS, like counts, view counts |

> **Linearisability in one line:** if operation A finishes before B starts, B must see A's effect. Once any reader has seen the new value, no later reader may see the old one.

**Linearisable vs serialisable:** serialisability is about transactions (multi-object) behaving as if run one at a time, in some order. Linearisability is about single objects respecting real time. A database can be one, both or neither.

:::caution[Causal consistency]
Causal consistency is the strongest model that stays available during a network partition, which makes it a useful middle ground.
:::

**Session guarantees** (useful with replicas, detailed on the Leader-Based Replication page):

- **Read-your-writes:** you always see your own updates (read your own profile from the leader).
- **Monotonic reads:** you never see data go backwards in time (pin each user to one replica).
- **Consistent prefix:** you see writes in the order they happened, so an answer never appears before its question.

## 3. CAP

<iframe class="viz" src="/notes/viz/consistency-failure-models-cap/cap-pacelc-steps.html" title="CAP and PACELC" loading="lazy"></iframe>

*Interactive: two replicas, A and B, hold the same value and replicate over a network link. When the link partitions, the isolated replica B must either reject writes to stay consistent (CP) or accept them and risk the replicas diverging (AP). With a healthy network there is still a PACELC choice between lower latency and stronger consistency.*

**Try it:** step through the story, then on the last step partition the network and compare consistency-first with availability-first; heal it to see the PACELC question.

- **C:** linearisability.
- **A:** every request to a non-failed node gets a response (no time limit).
- **P:** the system keeps running when the network splits nodes into groups that cannot talk.
- Partitions happen whether you like it or not, so the real choice is what a node does when it cannot reach the others:
  - **CP:** refuse or time out rather than risk stale data. etcd, ZooKeeper, Spanner, HBase, a single-leader database whose isolated side stops accepting writes.
  - **AP:** keep answering and reconcile later. Cassandra, Riak, CouchDB, DynamoDB with eventually consistent reads.

**Using CAP carefully (DDIA and Database Internals):**

- CAP's C is not ACID's C.
- CAP's A is stricter than everyday "high availability".
- It only covers partitions, not crashes, slow nodes or disk failures.
- It is a spectrum, not a switch: Cassandra with QUORUM behaves far more consistently than with ONE.
- Most systems are neither fully CP nor fully AP. Describe the specific guarantee instead of picking a letter.

**Harvest and yield**

- **Yield:** the share of requests answered.
- **Harvest:** how complete each answer is.
- A search returning results from 99 of 100 shards gives up a little harvest to keep yield, which is usually better than failing.

## 4. PACELC

**If Partitioned:** Availability or Consistency. **Else:** Latency or Consistency.

- Even with a healthy network, stronger consistency needs replicas to coordinate, which costs round trips.
- Examples: Cassandra and DynamoDB are PA/EL (available in partitions, low latency normally). Spanner and a synchronously replicated relational database are PC/EC.
- <mark>This is often the more useful framing in interviews, because partitions are rare but latency is constant.</mark>

## 5. Failure models

From easiest to hardest to handle:

| Model | What happens | Example |
| --- | --- | --- |
| Fail-stop | Node halts, and others can detect it reliably | Server powers off; pings fail |
| Crash | Node halts silently; detection needs heartbeats and timeouts | Process dies without telling anyone |
| Crash-recovery | Node crashes, comes back, and must recover its state from disk | Database restarts and replays its WAL |
| Omission | Node fails to send or receive some messages | Dropped packets, partitions |
| Timing (temporal) | Correct answer, but too late to be useful | GC pause, overloaded network |
| Byzantine | Arbitrary or malicious behaviour | Compromised node lying about data |

- Most databases assume crash faults.
- Byzantine fault tolerance needs **3f + 1 nodes to survive f traitors**, so it appears mainly in blockchains and aerospace.

**Why detecting failure is hard:** a node that does not reply may have crashed, may be slow, or the network may have lost the request or the reply. From outside these look the same.

> A timeout is a guess.

| Timeout | Consequence |
| --- | --- |
| Too short | Healthy nodes declared dead: needless failovers and extra load |
| Too long | Users wait on a node that really is dead |

:::caution[Process pauses]
A GC pause, VM suspension or disk stall can freeze a node for seconds. It may come back still believing it is the leader. Leases therefore need **fencing tokens**: a number that increases with each new lease, so storage rejects writes from a stale holder.
:::

## 6. The fallacies of distributed computing

Assumptions that are false (Peter Deutsch):

1. The network is reliable.
2. Latency is zero.
3. Bandwidth is infinite.
4. The network is secure.
5. Topology does not change.
6. There is one administrator.
7. Transport cost is zero.
8. The network is homogeneous.

Add from Database Internals:

- Processing is not instantaneous.
- Clocks are not synchronised.
- Queues are not infinite: a growing queue only adds latency; use backpressure.

:::caution[Clocks]
Time-of-day clocks can jump (NTP corrections) and differ between machines, so **never use them to order events across nodes**. Use monotonic clocks for timeouts and logical clocks (Lamport, vector) for ordering. See IDs, Clocks and Ordering.
:::

## 7. Impossibility results worth naming

- **Two Generals:** over an unreliable link two parties can never be certain they agree; there is always one more acknowledgement needed.
- **FLP:** in a fully asynchronous system, no deterministic algorithm can guarantee consensus if even one process may crash. Real systems use timeouts (partial synchrony) to make progress.

## 8. Where it shows up in interviews

:::tip[Say it in the interview]
- Decide consistency **per feature**: "Seat booking must be strongly consistent; the seat map can be a few seconds stale."
- When you choose a database, say what happens during a partition and what latency strong reads cost.
- Mention read-your-writes when a user edits something and then views it (profile, post, settings).
:::

:::danger[Common mistake]
"We chose AP because of CAP" with nothing else. Say what users will see: stale reads for how long, and how conflicts are resolved.
:::

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · Name four different meanings of "consistency" in system design.</strong></summary>

**Answer:** ACID consistency (application invariants hold), CAP consistency (linearisability), eventual consistency (replicas converge), and consistent hashing (a partitioning technique, unrelated).

</details>

<details>
<summary><strong>02 · Define linearisability in one sentence.</strong></summary>

**Answer:** The system behaves as if there were a single copy of the data and every operation takes effect atomically at some point between its start and end, so once a write completes every later read sees it.

</details>

<details>
<summary><strong>03 · How do linearisability and serialisability differ?</strong></summary>

**Answer:** Serialisability is about transactions over many objects behaving as if run one after another in some order. Linearisability is about single-object reads and writes respecting real-time order. A system can provide either without the other.

</details>

<details>
<summary><strong>04 · Why is causal consistency attractive for something like comment threads?</strong></summary>

**Answer:** It guarantees replies appear after the comments they answer, which is what users notice, while unrelated comments can appear in any order. It stays available during partitions, unlike linearisability.

</details>

<details>
<summary><strong>05 · Why is "we pick CA" not a sensible answer for a distributed system?</strong></summary>

**Answer:** You cannot choose not to have network partitions. When one happens, each node must either refuse requests or risk stale answers, so the choice is only between CP and AP behaviour.

</details>

<details>
<summary><strong>06 · What does PACELC add to CAP?</strong></summary>

**Answer:** Even with no partition there is a trade-off between latency and consistency, because stronger guarantees need replicas to coordinate. That cost is paid on every request, not only during rare partitions.

</details>

<details>
<summary><strong>07 · Classify ZooKeeper and Cassandra under CAP and PACELC.</strong></summary>

**Answer:** ZooKeeper is CP and PC/EC: the minority side stops serving writes, and writes need a majority even when healthy. Cassandra is AP and PA/EL: it keeps serving during partitions and favours low latency, with tunable consistency.

</details>

<details>
<summary><strong>08 · A user updates their bio, refreshes, and sees the old one. Which guarantee is missing and how do you fix it?</strong></summary>

**Answer:** Read-your-writes. Read data the user can edit from the leader (or a replica known to be caught up past the user's last write timestamp); read other users' data from followers.

</details>

<details>
<summary><strong>09 · Why is it impossible to tell a crashed node from a slow one?</strong></summary>

**Answer:** In both cases no reply arrives. The request or reply may also have been lost in the network. A timeout only tells you nothing came back in time.

</details>

<details>
<summary><strong>10 · What is a fencing token and what problem does it solve?</strong></summary>

**Answer:** A number that increases every time a lock or lease is granted. Storage rejects writes carrying an older token, so a node that paused (for example in GC) and still thinks it holds the lease cannot corrupt data.

</details>

<details>
<summary><strong>11 · Order these failure models by difficulty: Byzantine, crash, fail-stop, omission, timing.</strong></summary>

**Answer:** Fail-stop, crash, omission, timing, Byzantine.

</details>

<details>
<summary><strong>12 · Why should you not order events across machines by wall-clock timestamps?</strong></summary>

**Answer:** Clocks on different machines drift and can jump when NTP corrects them, so a later event can get an earlier timestamp. Use logical clocks for ordering and monotonic clocks for timeouts.

</details>

<details>
<summary><strong>13 · What do harvest and yield mean?</strong></summary>

**Answer:** Yield is the fraction of requests that get an answer; harvest is how complete each answer is. Returning partial results when some shards are down trades harvest to keep yield.

</details>

---

**Sources:** your Introduction (consistency and failure models) and Databases (trade-offs, distributed pitfalls) notes; DDIA ch. 5 (replication lag), ch. 8 (unreliable clocks, process pauses, fencing), ch. 9 (linearisability, causality, CAP); van Steen, Distributed Systems, ch. 7 (consistency models); Database Internals ch. 8 and 11 (via your notes).
