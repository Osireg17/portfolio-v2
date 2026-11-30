---
title: Counters, Hot Keys and Top K
description: Counting at very high write rates with sharded counters, other ways to cut contention, fixing hot keys by salting, and computing Top K and trending items with windows, heaps and count-min sketches.
sidebar:
  order: 12
---

:::note[Key points]
- A single counter row hit by millions of increments causes **lock contention**: every write queues for the same row.
- **Sharded counters** split one counter into N sub-counters; each write updates a random (or least-loaded) shard; reads sum the shards.
- More shards = cheaper writes, more expensive reads. Cache the summed value and refresh it periodically; accept slight staleness.
- Choose shard count by expected popularity and adjust dynamically.
- The same idea (salt the key, spread the writes, merge on read) fixes hot keys in caches and databases generally.
- **Top K / trending:** count per window in sharded counters or a stream processor, keep a heap of the top K, and use approximate structures (**count-min sketch**) at very high volume.
:::

## What is it

This page is about counting at very high write rates. A **sharded counter** splits one counter into N sub-counters: each write updates one shard, and a read sums them all. The same pattern (salt the key, spread the writes, merge on read) fixes **hot keys** in general. **Top K** (trending items) counts per window and keeps the K largest, using approximate structures at very high volume.

## How does it work

The sections below cover the problem with a single counter, sharded counters (choosing the shard count and the shard on write, reading efficiently), other ways to reduce contention, hot keys in general, and Top K and trending.

## 1. The problem

> Likes on a celebrity's post, views on a viral video, retweets: thousands of increments per second on one counter.

- <mark>One row means every increment takes the same lock, so writes queue up and latency spikes.</mark>
- Read and write load both concentrate on one node.
- Counts must still be roughly right.

## 2. Sharded counters

Split each counter into N shards, each an independent sub-counter on possibly different nodes.

:::note
- **Write:** pick a shard and increment it. Contention drops by about N.
- **Read:** sum all shards.
:::

<iframe class="viz" src="/notes/viz/counters-hot-keys-and-top-k/sharded-counter-architecture-diagram.html" title="Writes spread over shards, a periodic sum feeds a cache" loading="lazy"></iframe>

**API**

```txt
createCounter(counter_id, number_of_shards)
writeCounter(counter_id, action_type)   -- increment or decrement one shard
readCounter(counter_id)                 -- sum of all shards
```

**Choosing the shard count**

- <mark>Too few: write contention. Too many: reads must sum many shards.</mark>
- Base it on expected popularity (follower count, post type) and adjust dynamically as traffic changes.

**Choosing a shard on write**

- **Round robin:** simple; uneven if processing times vary.
- **Random:** even on average; ignores node load.
- **Metrics-based:** a load balancer sends to the least-loaded shard.

<iframe class="viz" src="/notes/viz/counters-hot-keys-and-top-k/sharded-counter-steps.html" title="A sharded counter, step by step" loading="lazy"></iframe>

:::tip[Reading efficiently]
Periodically aggregate the shards and cache the sum (Redis), persisting it (Cassandra). Most reads hit the cached value; counts may be a few seconds stale, which is fine for likes and views.
:::

**Placement:** counters for global audiences can live near users (edge); internal metrics near application servers.

## 3. Other ways to reduce counter contention

- **Atomic increments** (Redis INCR, SQL SET n = n + 1) are fine at moderate load.
- **Batching / write-back:** buffer increments in memory or a queue and flush every second (accept losing a little on a crash).
- **Stream aggregation:** publish like events to Kafka; a stream processor counts per key per window and writes totals.
- **CRDT counters** (G-Counter, PN-Counter) when counters are updated in several regions.

:::caution[Idempotency]
A "like" must be counted once per user. Store (user, post) in a set or table with a unique constraint and derive or reconcile counts from it.
:::

## 4. Hot keys in general

> Salt the key, spread the writes, merge on read: the same pattern fixes hot keys in caches and databases.

- **Salt the key:** write to key#0..key#N-1, read all and merge.
- **Replicate hot reads:** several cache copies, or a small in-process cache in front.
- **Detect hot keys:** sample traffic and handle the top few specially (celebrity users in feed fan-out).

<iframe class="viz" src="/notes/viz/counters-hot-keys-and-top-k/salted-hot-key-diagram.html" title="Salting a hot key: spread the writes, merge on read" loading="lazy"></iframe>

## 5. Top K and trending

- **Trending hashtags:** counters per hashtag per region per time window; promote to a global counter when a regional threshold is passed.
- **Exact top K:** count per key, then keep a min-heap of size K (O(n log K)). Fine when the key space fits.
- **At very high volume:** a **count-min sketch** estimates counts in fixed memory (<mark>may overcount, never undercounts</mark>), paired with a heap of the top K candidates. Merge per-partition results.
- **Windows:** tumbling windows (every minute) or sliding windows; precompute 1 min, 1 h, 1 day rollups.

<iframe class="viz" src="/notes/viz/counters-hot-keys-and-top-k/count-min-sketch-steps.html" title="A count-min sketch, step by step" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/counters-hot-keys-and-top-k/top-k-pipeline-diagram.html" title="A trending pipeline: events, Kafka, Flink, Redis and an API" loading="lazy"></iframe>

## 6. Evaluation

| Property | How it is met |
| --- | --- |
| Availability | No single counter row; losing one shard loses only part of the count until it recovers |
| Scalability | Add shards and nodes for popular counters |
| Reliability | Persist aggregates; reconcile from the event log if counts drift |
| Consistency | Eventual; displayed counts lag slightly |

## Why do we use it

- **One counter row means every increment takes the same lock,** so writes queue and latency spikes, and all the load lands on one node.
- **Sharding the counter** cuts contention by about N, at the price of more expensive reads, which you soften by caching the summed value.
- **The same pattern** works for any hot key in a cache or database: write to key#0 to key#N-1 and merge on read.
- **Approximation** (a count-min sketch) gives Top K in fixed memory when there are too many distinct keys to count exactly. It may overcount but never undercounts.
- **Eventual consistency is acceptable here:** likes and views can lag a few seconds without anyone minding.

## When do we use it

- **Moderate load:** an atomic increment (Redis INCR, SQL `SET n = n + 1`) is fine.
- **A very hot counter** (a celebrity's likes, a viral video's views): a sharded counter, sized by expected popularity and adjusted dynamically.
- **A little loss is acceptable:** batching or write-back, buffering increments in memory or a queue and flushing every second.
- **Heavy event streams:** publish events to Kafka and let a stream processor count per key per window.
- **Counters updated in several regions:** CRDT counters (G-Counter, PN-Counter).
- **Top K:** an exact min-heap when the key space fits in memory, a count-min sketch plus a heap when it does not.
- **A "like" must count once per user:** store (user, post) with a unique constraint and derive or reconcile the count from it.

## Where do we use it

- **Likes, views and retweets** (YouTube, Instagram, Twitter).
- **Trending topics, Top K songs and leaderboards** (Redis sorted sets).
- **Rate limiter counters and ad click aggregation.**
- **Hot keys in caches** and celebrity users in feed fan-out.

## Example

**Likes on a celebrity's post.** Create the counter with N shards. Each like increments one shard, chosen randomly or by load, so no single row is locked by every request. A background job sums the shards periodically and caches the total in Redis, and most reads hit that cached value, which may be a few seconds stale. Each like is also stored as a (user, post) row with a unique constraint, so one user's like is counted once, and counts can be reconciled from that table if they drift.

**Trending hashtags.** Events go into Kafka. A stream processor such as Flink counts per hashtag in windows and writes the top K into a Redis sorted set that the API reads, with a nightly batch job doing an exact recount.

## 7. Where it shows up in interviews

- Likes and view counts (YouTube, Instagram, Twitter).
- Top K songs or trending topics; leaderboards (Redis sorted sets).
- Rate limiter counters, ad click aggregation.

:::tip[Say it in the interview]
"I would not update one row per like; I would shard the counter or aggregate in a stream and show a cached total that may lag a few seconds."
:::

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · Why does a single counter row fail at high write rates?</strong></summary>

**Answer:** Every increment needs the same row lock, so writes serialise, queue and time out, and all load lands on one node.

</details>

<details><summary><strong>02 · How does a sharded counter work for writes and reads?</strong></summary>

**Answer:** Writes increment one of N sub-counters (chosen randomly or by load); reads sum all N. Contention falls by about N, reads cost more.

</details>

<details><summary><strong>03 · What is the trade-off in choosing the number of shards?</strong></summary>

**Answer:** More shards reduce write contention but make each read sum more shards. Size by expected popularity and adjust dynamically.

</details>

<details><summary><strong>04 · How do you keep reads of a sharded counter cheap?</strong></summary>

**Answer:** Periodically sum the shards and cache the total; serve reads from the cache and accept a few seconds of staleness.

</details>

<details><summary><strong>05 · How do you make sure a user's like is counted only once?</strong></summary>

**Answer:** Record (user, post) with a uniqueness constraint or in a set, and only increment when the insert succeeds; reconcile counts from that record if needed.

</details>

<details><summary><strong>06 · How would you compute the top 10 trending hashtags in the last hour?</strong></summary>

**Answer:** Stream hashtag events into a processor counting per hashtag in sliding or tumbling windows, keep a min-heap of the top 10 per partition, merge partitions, and store the result in a Redis sorted set.

</details>

<details><summary><strong>07 · What is a count-min sketch and when would you use it?</strong></summary>

**Answer:** A fixed-size probabilistic structure that estimates item counts (possibly overestimating, never under). Use it for heavy hitters when there are too many distinct keys to count exactly.

</details>

<details><summary><strong>08 · How do you handle a hot key in a cache?</strong></summary>

**Answer:** Replicate it across several cache nodes or keys (salting), add a small in-process cache in front, and detect hot keys so they get special handling.

</details>

---

**Sources:** your Sharded Counters notes; DDIA ch. 6 (skewed workloads) and ch. 11 (stream processing windows); System Design Interview vol 1, ch. 6 and 13.
