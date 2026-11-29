---
title: Scalability, Availability and Reliability
description: Scaling up vs out, describing load and latency with percentiles, availability in nines, MTBF and MTTR, fault types and fault tolerance techniques.
sidebar:
  order: 2
---

:::note[Key points]
- **Scalability:** handling more load by adding resources without performance falling off. Scale up (bigger machine) or out (more machines); most real systems do both.
- Describe load with **load parameters** (requests per second, read:write ratio, fan-out) and performance with **percentiles** (p50, p99), not averages.
- **Availability:** the share of time the system is usable. Measured in nines; 99.9% allows about 8.8 hours of downtime a year.
- **Reliability:** continuing to work correctly when things go wrong. Measured with MTBF (how long between failures) and MTTR (how long to recover).
- **Fault tolerance** comes from redundancy: replication, no single points of failure, and recovery from checkpoints.
- Scaling is iterative: find the bottleneck, fix it, find the next one.
:::

## 1. Reliability, scalability, maintainability

DDIA frames every data system around three concerns:

- **Reliable:** keeps working correctly when faults happen (hardware, software bugs, human error).
- **Scalable:** has reasonable ways to cope as load grows.
- **Maintainable:** different people can keep running and changing it over time.

> A **fault** is one component going wrong. A **failure** is the whole system no longer serving users. The aim is to stop faults turning into failures.

## 2. Describing load and performance

**Load parameters** depend on the system: requests per second, read:write ratio, concurrent users, cache hit rate, or Twitter's followers per user (fan-out).

**Performance** questions:

- If load goes up and resources stay the same, how does performance change?
- If load goes up, how much must resources grow to keep performance the same?

**Use percentiles, not averages.**

- Response time varies on every request, so treat it as a distribution.
- **p50 (median):** half of requests are faster than this.
- **p99:** 1 in 100 requests is slower. <mark>These **tail latencies** often hit the most valuable users, who have the most data.</mark>
- Amazon measures internal services at p99.9 because slow requests were costing sales.
- **Tail latency amplification:** if one user request calls many back ends in parallel, the slowest call sets the response time, so even a small share of slow back-end calls makes many user requests slow.
- Latency is time waiting to be handled; response time is what the client sees (network plus queueing plus service).

## 3. Scaling up vs scaling out

| Aspect | Vertical (scale up) | Horizontal (scale out) |
| --- | --- | --- |
| How | More CPU, RAM, disk on one machine | More machines behind a load balancer |
| Complexity | Low; no code changes | High; needs stateless services, partitioning |
| Limit | Hard ceiling on hardware | Practically unlimited |
| Cost | Top-end hardware costs disproportionately more | Commodity hardware |
| Failure | Single point of failure | Other nodes take over |
| Typical use | Databases early on, legacy monoliths | Web and application tiers, caches, distributed stores |

<iframe class="viz" src="/notes/viz/scalability-availability-reliability/scaling-steps.html" title="Scaling up versus scaling out" loading="lazy"></iframe>

*Interactive: vertical scaling improves or replaces the existing server, going from 1 CPU, 8 GB RAM and 1 TB SSD, to dual-core, 16 GB and 3 TB, to quad-core, 32 GB and 5 TB, until it hits a hardware ceiling and stays a single point of failure. Horizontal scaling adds more same-size nodes behind a load balancer; three of the small servers give 3 CPU, 24 GB RAM and 3 TB SSD in total, and when one node fails the others take over.*

:::tip[Hybrid is normal]
Stateless app servers scale out; the database scales up first, then adds read replicas, then shards.
:::

- **Elasticity:** adding and removing resources automatically as load changes. Stateless services are easy to make elastic; stateful ones are not.

**Other kinds of scalability (van Steen)**

| Kind | Meaning |
| --- | --- |
| Size | More users and resources |
| Geographical | Users far apart, so latency matters |
| Administrative | Many organisations sharing the system |

## 4. What makes a system scale out

- **Stateless services:** keep session data in a shared store (Redis) or a token, so any server can handle any request. Then a load balancer can spread the load.
- **Load balancing:** spreads requests, removes unhealthy servers, enables rolling deploys.
- **Caching:** keeps hot data in memory, so the database sees far fewer reads.
- **Async processing:** queue slow work (emails, video processing) so request threads return quickly, and scale workers separately.
- **Partitioning (sharding):** split data across database nodes when one cannot take the writes or storage. Cross-shard queries and transactions get harder.
- **Replication:** read replicas scale reads and give failover.
- **CDN:** serve static content from the edge.

## 5. Bottlenecks

> A system runs only as fast as its slowest part. Scaling is a loop: measure, find the bottleneck, fix it, repeat.

| Bottleneck | Symptoms | Typical fixes |
| --- | --- | --- |
| CPU | High utilisation, slow processing | Better algorithms, scale out |
| Memory | Swapping, GC thrashing | Fix leaks, cache carefully, better data structures |
| Disk I/O | Long I/O queues, slow queries | Indexes, SSDs, caching |
| Network | Saturated links, chatty services | Compression, batch APIs, CDN |
| Database reads | Slow queries, many connections | Cache, read replicas, connection pooling |
| Database writes | Write latency, lock contention | Sharding, write-optimised storage, batching |
| Application | Low resource use but poor throughput | Async, concurrency, remove blocking calls |

:::tip[Interview pattern]
Name the likely first bottleneck (usually database reads), fix it (cache), name the next one (writes), fix it (sharding), and state the cost (cross-shard queries, harder transactions).
:::

## 6. Availability

Availability is the percentage of time the service is usable.

$$
A(\%) = \left( \frac{\text{Total Time} - \text{Downtime}}{\text{Total Time}} \right) \times 100
$$

| Availability | Downtime per year | Per month (approx.) |
| --- | --- | --- |
| 99% (two nines) | 3.65 days | 7.2 hours |
| 99.9% (three nines) | 8.76 hours | 43 minutes |
| 99.99% (four nines) | 52.6 minutes | 4.3 minutes |
| 99.999% (five nines) | 5.26 minutes | 26 seconds |

- An **SLA** is the promise to customers, usually with refunds if missed. Major cloud providers set 99.9% or higher.
- Providers decide what counts: some exclude planned maintenance, partial outages or attacks.
- **Components in series multiply:** if a request needs three services each at 99.9%, end-to-end availability is about 99.7%. <mark>Adding dependencies lowers availability.</mark>
- **Redundant components in parallel** raise it: two independent 99% replicas give about 99.99%, provided they do not fail together.

## 7. Reliability, MTBF and MTTR

Reliability is the probability the service works correctly over a period.

- **MTBF (mean time between failures):** higher is better.
- **MTTR (mean time to repair):** lower is better.
- **MTTF (mean time to failure):** used for parts that are replaced rather than repaired.

$$
\text{MTBF} = \frac{\text{Total Elapsed Time} - \text{Sum of Downtime}}{\text{Total Number of Failures}}
$$

$$
\text{MTTR} = \frac{\text{Total Maintenance Time}}{\text{Total Number of Repairs}}
$$

:::caution[Availability ≈ MTBF / (MTBF + MTTR)]
- Highly available but unreliable: fails often, recovers in seconds.
- Reliable but poorly available: rarely fails, takes days to fix.
:::

<iframe class="viz" src="/notes/viz/scalability-availability-reliability/availability-vs-reliability-steps.html" title="Availability versus reliability" loading="lazy"></iframe>

*Interactive: a chart with reliability (how long between failures) on the horizontal axis and availability (share of time up) on the vertical axis. A system that is highly available but unreliable, one that is reliable but poorly available, and one that is poor at both are all undesirable. The top-right region, high on both, is the desirable region.*

**Maintainability**: how quickly the system can be restored and changed. Low MTTR depends on it.

- **Operability:** easy to run.
- **Simplicity:** easy to understand.
- **Evolvability:** easy to change.

## 8. Kinds of fault

- **Hardware faults:** disks, RAM, power. Usually random and independent. Handled by redundancy (RAID, dual power, replicas).
- **Software faults:** bugs, runaway processes, cascading failures. <mark>These are correlated across nodes, so they cause more outages.</mark> Handled by testing, isolation, monitoring, fast rollback.
- **Human error:** the leading cause of outages in studies. Handled by good tooling, sandboxes, gradual rollouts, quick rollback and clear monitoring.

## 9. Fault tolerance techniques

- **Replication:** copies on several nodes. Synchronous replication favours consistency; asynchronous favours availability and latency.

<iframe class="viz" src="/notes/viz/scalability-availability-reliability/failover-steps.html" title="Failover to a replica" loading="lazy"></iframe>

*Interactive: an application server sends requests to a load balancer that spreads them across databases A, B and C. When one database fails, a failover component detects it and switches to a standby replica, and the load balancer routes that database's traffic to the replica.*

- **Checkpointing:** save state periodically and restart from the last good checkpoint. The checkpoints must form a **consistent state**: no process should record receiving a message that another process's checkpoint says was never sent.

<iframe class="viz" src="/notes/viz/scalability-availability-reliability/checkpoint-steps.html" title="Consistent and inconsistent checkpoints" loading="lazy"></iframe>

*Interactive: three processes, j, i and k, each with a checkpoint, exchange messages m1 (j to i) and m2 (i to k). In a consistent state, no checkpoint records receiving a message whose send is not recorded. In an inconsistent state, a checkpoint records a receive whose send is not recorded, an effect without a cause.*

- **Remove single points of failure:** multiple instances, multiple availability zones, multiple regions for the most critical paths.
- **Failover:** detect failure and switch to a standby, automatically where possible.
- **Monitoring:** you cannot scale or recover what you cannot see.

## 10. Where it shows up in interviews

- Non-functional requirements: state availability and latency targets as numbers and percentiles.
- High-level design: stateless services behind a load balancer, replicas, no single point of failure.
- Deep dives: "what is the bottleneck at 10x load?" and "what happens when this node dies?"

:::tip[Say it in the interview]
"Synchronous replication costs us latency; every extra dependency costs us availability."
:::

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · Why report p99 latency rather than the average?</strong></summary>

**Answer:** The average hides slow requests. p99 shows what the slowest 1% experience, and those are often the heaviest, most valuable users.

</details>

<details>
<summary><strong>02 · What is tail latency amplification?</strong></summary>

**Answer:** When one user request fans out to many back-end calls, it is as slow as the slowest call, so a small share of slow back-end calls makes a large share of user requests slow.

</details>

<details>
<summary><strong>03 · Give two reasons to prefer scaling out over scaling up, and one reason to scale up first.</strong></summary>

**Answer:** Scaling out has no hardware ceiling and removes the single point of failure. Scaling up first is simpler: no code changes and no distributed-systems problems, which is why databases often start there.

</details>

<details>
<summary><strong>04 · What must be true of an application server before you can scale it horizontally behind a load balancer?</strong></summary>

**Answer:** It should be stateless, with session data kept in a shared store or a token, so any instance can serve any request.

</details>

<details>
<summary><strong>05 · How much downtime per year does 99.99% allow?</strong></summary>

**Answer:** About 52.6 minutes, or roughly 4.3 minutes a month.

</details>

<details>
<summary><strong>06 · A request passes through three services, each 99.9% available. What is the end-to-end availability, and what does that teach you?</strong></summary>

**Answer:** About 0.999³ ≈ 99.7%. Every synchronous dependency lowers availability, so keep critical paths short and remove dependencies where possible.

</details>

<details>
<summary><strong>07 · How can a system be highly available but not very reliable?</strong></summary>

**Answer:** It fails often (low MTBF) but recovers very quickly (low MTTR), so total downtime stays small.

</details>

<details>
<summary><strong>08 · Why do software faults cause more large outages than hardware faults?</strong></summary>

**Answer:** Hardware faults are mostly random and independent, so redundancy covers them. A software bug runs on every node at once, so the faults are correlated and redundancy does not help.

</details>

<details>
<summary><strong>09 · Your read-heavy app's database is at 90% CPU. Walk through the next two bottlenecks and fixes.</strong></summary>

**Answer:** Add a cache and read replicas to take reads off the primary. As traffic grows, writes on the primary become the bottleneck, so shard by a key such as user ID, accepting harder cross-shard queries and transactions.

</details>

<details>
<summary><strong>10 · What makes a set of checkpoints consistent?</strong></summary>

**Answer:** No checkpoint records receiving a message that the sender's checkpoint says was never sent. Otherwise restoring would create effects without causes.

</details>

<details>
<summary><strong>11 · What is the difference between a fault and a failure?</strong></summary>

**Answer:** A fault is one component deviating from its spec. A failure is the system as a whole no longer serving users. Fault tolerance stops faults becoming failures.

</details>

---

**Sources:** your Introduction (non-functional characteristics) and Scalability notes; DDIA ch. 1; System Design Interview vol 1, ch. 1 and 2; van Steen, Distributed Systems, ch. 1 (scalability dimensions).
