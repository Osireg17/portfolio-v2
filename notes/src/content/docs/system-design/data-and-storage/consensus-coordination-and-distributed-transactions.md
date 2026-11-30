---
title: Consensus, Coordination and Distributed Transactions
description: How nodes agree on one value with Raft and Paxos, failure detection, coordination services with leases and fencing tokens, and atomic commit across shards with two-phase commit and its alternatives.
sidebar:
  order: 7
---

:::note[Key points]
- **Consensus** gets nodes to agree on one value (a leader, the order of a log) despite crashes. It needs a **majority**: 2f + 1 nodes tolerate f failures.
- **Raft:** leader election by majority vote in numbered terms; the leader replicates a log; an entry is committed once a majority stores it.
- **Paxos:** prepare/promise then accept/accepted; Multi-Paxos keeps a stable leader.
- In practice you use a coordination service built on consensus (**ZooKeeper, etcd, Consul**) for leader election, locks, config and membership. Do not put high-volume data in it.
- **Leases need fencing tokens**, because a paused node can wake up still believing it holds the lease.
- **2PC** commits atomically across shards but **blocks** if the coordinator dies after the votes. Spanner runs 2PC over Paxos groups. Across services, prefer **sagas**.
:::

## What is it

**Consensus** gets a group of nodes to agree on one value, such as who the leader is or the next entry in a log, even if some nodes crash. It needs a **majority**: 2f + 1 nodes tolerate f failures. The main algorithms are **Raft** and **Paxos**. In practice you use them through a coordination service (ZooKeeper, etcd, Consul). **Two-phase commit (2PC)** is a related but different protocol: it makes one transaction commit atomically across several shards.

## How does it work

The sections below cover what consensus provides, Raft, Paxos, failure detection, coordination services with leases and fencing tokens, and distributed transactions with 2PC and its alternatives.

## 1. What consensus provides

A correct protocol guarantees:

| Property | Meaning |
| --- | --- |
| Agreement | Everyone decides the same |
| Validity | The value was actually proposed |
| Integrity | Decide once |
| Termination | Non-failed nodes eventually decide |

What you can build with it:

- **Leader election** without split brain.
- **Linearisable compare-and-set**, hence locks and uniqueness checks ("only one user gets this username").
- **Total order broadcast:** every node applies the same messages in the same order (a replicated log). This is equivalent to consensus and is how replicated state machines work.
- **Atomic commit** across nodes.

> **FLP impossibility:** in a fully asynchronous system no deterministic algorithm guarantees consensus if even one node may crash. Real systems use timeouts (partial synchrony) and are **safe always, live usually**.

## 2. Raft

<iframe class="viz" src="/notes/viz/consensus-coordination-and-distributed-transactions/raft-leader-failover-steps.html" title="Raft leader failover, step by step" loading="lazy"></iframe>

- **Roles:** leader, follower, candidate. Time is divided into numbered **terms**, with at most one leader per term.
- **Election:** a follower that hears no heartbeat within its (randomised) election timeout becomes a candidate, increments the term and asks for votes. Each node votes once per term and refuses candidates whose log is behind its own. A majority wins. Random timeouts make split votes rare.
- **Log replication:** clients send commands to the leader; it appends them and sends AppendEntries to followers. <mark>An entry is **committed** once a majority has stored it</mark>, then applied to each state machine in order.
- **Safety:** a leader that sees a higher term steps down. Only a node with all committed entries can win, so committed entries are never lost.
- Used by etcd, Consul, CockroachDB, TiKV, Kafka KRaft.

## 3. Paxos

- Roles: proposers, acceptors, learners.
- **Phase 1 (prepare/promise):** a proposer picks a number n and asks a majority to promise not to accept proposals below n; they reply with any value already accepted.
- **Phase 2 (accept/accepted):** the proposer asks the majority to accept a value (the highest previously accepted, or its own). Once a majority accepts, it is chosen.
- **Multi-Paxos:** keep a stable leader so later log slots skip phase 1. Used in Spanner (Paxos groups) and Chubby.
- ZooKeeper uses ZAB, a similar atomic broadcast protocol.

<iframe class="viz" src="/notes/viz/consensus-coordination-and-distributed-transactions/paxos-rounds-diagram.html" title="The two phases of one Paxos round" loading="lazy"></iframe>

:::note[Fault tolerance]
Crash-fault consensus needs **2f + 1** nodes for f failures (3 tolerate 1, 5 tolerate 2). Byzantine consensus needs **3f + 1** (PBFT, blockchains).
:::

:::caution[Cost]
Every decision needs a majority round trip, so throughput and latency are bounded, and a minority partition cannot make progress (CP).
:::

## 4. Failure detection

> Consensus, failover and quorums all depend on deciding which nodes are alive, and a slow node looks the same as a dead one.

- **Heartbeats with timeouts:** simple; tune interval and timeout.
- **Phi-accrual detector:** outputs a suspicion level from the distribution of recent heartbeat gaps, adapting to network conditions (Cassandra, Akka).
- **SWIM (outsourced pings):** if A cannot reach B, A asks a few other nodes to ping B, avoiding false alarms from one bad link (Consul's memberlist).
- **Gossip-based:** nodes spread heartbeat counters; a counter that stops increasing marks the node as failed.

## 5. Coordination services: ZooKeeper, etcd, Consul

A small, strongly consistent, replicated key-value store with watches, built on consensus. Use it for:

- **Leader election** (an ephemeral node or a lease; whoever holds it leads).
- **Distributed locks.**
- **Configuration** and **service discovery** (which nodes are alive, which partition is where), with watches to push changes.
- **Membership** and partition assignment (Kafka formerly, HBase, Hadoop).

:::danger[Do not use it as a general database]
It is designed for small, slowly changing metadata, and writes go through the leader.
:::

**Leases and fencing tokens (DDIA ch. 8)**

- A lease is a lock with a timeout, so a crashed holder does not hold it forever.
- Danger: the holder pauses (GC, VM suspend) past its lease, another node takes the lease, then the first wakes up and writes, believing it still holds it.
- **Fencing token:** the lock service returns an increasing number with each lease; the storage service rejects writes with a token lower than the highest it has seen. ZooKeeper's zxid can serve as one.

<iframe class="viz" src="/notes/viz/consensus-coordination-and-distributed-transactions/fencing-token-diagram.html" title="A fencing token rejects a write from a stale lease holder" loading="lazy"></iframe>

:::caution
Redis-based locks (Redlock) without fencing are not safe for correctness, only for efficiency (avoiding duplicate work).
:::

## 6. Distributed transactions and 2PC

When one operation touches several shards, either all commit or none (**atomic commit**).

**Two-phase commit (2PC)**

1. **Prepare:** the coordinator asks each participant to do the work and durably promise it can commit; each votes yes or no.
2. **Commit/abort:** if all vote yes, the coordinator durably logs COMMIT and tells everyone; otherwise ABORT.

<iframe class="viz" src="/notes/viz/consensus-coordination-and-distributed-transactions/two-phase-commit-steps.html" title="Two-phase commit, step by step" loading="lazy"></iframe>

:::danger[Blocking]
If the coordinator crashes after collecting yes votes but before sending the decision, participants are stuck holding locks ("in doubt") until it recovers. They cannot decide alone.
:::

- One unavailable participant aborts the whole transaction; latency is the slowest participant.
- Used by XA transactions (MySQL, Postgres PREPARE TRANSACTION), Kafka transactions.
- Mitigations: replicate the coordinator's log; make each participant a replicated group.
- **Three-phase commit:** adds a pre-commit phase and timeouts so participants can decide alone. Non-blocking under crashes but unsafe under network partitions, so rarely used.

**Modern approaches**

- **Spanner:** each shard is a Paxos group; 2PC runs between group leaders, so one machine failing does not block. **TrueTime** (bounded clock uncertainty plus commit-wait) gives external consistency. CockroachDB and YugabyteDB follow the same idea with hybrid logical clocks.
- **Calvin (FaunaDB):** agree on the order of transaction batches first via consensus, then every replica executes deterministically; no 2PC, but read and write sets must be known in advance.
- **Percolator (TiDB):** snapshot isolation with a timestamp oracle and client-driven 2PC.

:::tip[Across microservices: sagas]
A sequence of local transactions, each with a compensating action if a later step fails. Trades isolation for availability and loose coupling. See Sagas.
:::

:::caution[2PC is not 2PL]
Two-phase commit coordinates atomic commit across nodes; two-phase locking provides isolation within a database.
:::

## Why do we use it

- **Without agreement** two nodes can both believe they are leader (split brain), or two users can both get the same username.
- **Majorities overlap**, so two conflicting decisions cannot both be made. That is what makes leader election safe.
- **What it gives you:** leader election without split brain, linearisable compare-and-set (so locks and uniqueness checks), total order broadcast (a replicated log) and atomic commit.
- **The cost:** every decision needs a majority round trip, so throughput and latency are bounded, and a minority partition cannot make progress (CP).
- **Why 2PC:** it commits atomically across shards, but it blocks if the coordinator dies after the votes. That is why Spanner runs it over Paxos groups, and why across services you prefer sagas.

## When do we use it

- **You need exactly one leader, one lock holder, one owner of a username, or one agreed config:** use a coordination service built on consensus.
- **Do not use it for high-volume data.** It is built for small, slowly changing metadata, and every write goes through the leader.
- **A lease-based lock protects correctness:** add a fencing token. Redis-based locks (Redlock) without fencing are only safe for efficiency, such as avoiding duplicate work.
- **An atomic write across shards:** avoid it with a good shard key; otherwise 2PC within one database system.
- **Atomic work across microservices:** use a saga, not 2PC.

## Where do we use it

- **Raft:** etcd, Consul, CockroachDB, TiKV and Kafka KRaft. **Paxos:** Spanner (Paxos groups) and Chubby. **ZAB:** ZooKeeper.
- **Coordination services** handle leader election, distributed locks, configuration and service discovery, and membership and partition assignment (Kafka formerly, HBase, Hadoop).
- **2PC:** XA transactions (MySQL, Postgres PREPARE TRANSACTION) and Kafka transactions.
- **Interview designs:** job scheduler, distributed lock, config service and the Kafka controller.

## Example

**Only one scheduler runs a job.** The schedulers compete for a lease in etcd or ZooKeeper. The winner gets the lease and an increasing fencing token, and every write it makes carries that token. If the winner pauses for a long garbage collection past its lease, another scheduler takes over with a higher token. When the first wakes up and writes, the storage service rejects the stale token, so the job does not run twice.

**A unique username across shards.** Do the uniqueness check in a linearisable store (a single leader or consensus), or put a unique index on one shard keyed by the username.

## 7. Where it shows up in interviews

:::tip["How do you ensure only one scheduler runs a job?"]
A lease in ZooKeeper or etcd, with fencing tokens on writes.
:::

- "How do you make a username unique across shards?" A linearisable store (single leader or consensus) for the uniqueness check, or a unique index on one shard keyed by the username.
- "How do you keep a cross-shard transfer atomic?" Avoid it with a good shard key; otherwise 2PC within one database system, or a saga across services.
- Job scheduler, distributed lock, config service, Kafka controller.

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · Why does consensus need a majority, and how many nodes tolerate two failures?</strong></summary>

**Answer:** Any two majorities overlap, so two conflicting decisions cannot both be made. Tolerating f failures needs 2f + 1 nodes, so five nodes tolerate two.

</details>

<details><summary><strong>02 · Walk through a Raft leader election.</strong></summary>

**Answer:** A follower hears no heartbeat before its randomised timeout, becomes a candidate, increments the term and requests votes. Nodes vote once per term and only for candidates whose log is at least as up to date. A majority makes it leader; it then sends heartbeats.

</details>

<details><summary><strong>03 · When is a Raft log entry committed?</strong></summary>

**Answer:** When the leader knows a majority of nodes have stored it. Then it is applied to the state machine in log order and will never be lost.

</details>

<details><summary><strong>04 · What does FLP impossibility say, and how do real systems cope?</strong></summary>

**Answer:** In a fully asynchronous system, no deterministic algorithm can guarantee consensus terminates if one node may crash. Real systems assume partial synchrony and use timeouts, staying safe while usually making progress.

</details>

<details><summary><strong>05 · What should and should not go in ZooKeeper or etcd?</strong></summary>

**Answer:** Small, important, slowly changing metadata: leader election, locks, configuration, membership, partition maps. Not high-volume application data, because every write goes through consensus.

</details>

<details><summary><strong>06 · Why does a lease-based lock need a fencing token?</strong></summary>

**Answer:** The holder may pause past the lease expiry while another node takes the lock, then wake and write. An increasing token lets the storage reject writes from the stale holder.

</details>

<details><summary><strong>07 · Explain why 2PC is called blocking.</strong></summary>

**Answer:** After voting yes, a participant must wait for the coordinator's decision. If the coordinator crashes then, participants cannot safely commit or abort on their own and hold locks until it recovers.

</details>

<details><summary><strong>08 · How does Spanner avoid the main weakness of 2PC?</strong></summary>

**Answer:** Each participant and the coordinator is a Paxos-replicated group rather than a single machine, so one machine failing does not leave the protocol stuck.

</details>

<details><summary><strong>09 · You need consistent business operations across three services, each with its own database. What do you use?</strong></summary>

**Answer:** A saga: a sequence of local transactions with compensating actions, coordinated by events or an orchestrator, usually with the outbox pattern for reliable messaging. Not 2PC across services.

</details>

<details><summary><strong>10 · How does the SWIM failure detector reduce false positives?</strong></summary>

**Answer:** When A cannot reach B, it asks a few other nodes to ping B indirectly before suspecting it, so one bad link does not get B declared dead.

</details>

<details><summary><strong>11 · Why is total order broadcast equivalent to consensus?</strong></summary>

**Answer:** Agreeing on the next message in the order is a consensus decision, and repeated consensus produces a total order. A replicated log is both.

</details>

---

**Sources:** your Databases (Consensus, Failure Detection, Distributed Transactions) notes; DDIA ch. 8 and 9; Database Internals ch. 9, 13 and 14 (via your notes); van Steen, Distributed Systems, ch. 8.
