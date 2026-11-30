---
title: Caching and Distributed Caches
description: Where caches live, read and write patterns, keeping cache and database in sync, stampede, penetration and avalanche, LRU eviction, designing a distributed cache, and Memcached versus Redis.
sidebar:
  order: 8
---

:::note[Key points]
- A cache keeps a copy of hot data somewhere faster than the source of truth. It cuts latency and database load, at the cost of staleness and another system to run.
- Caches live at every layer: **client** (browser), **proxy/CDN**, **server** (Redis, Memcached, in-process), **database** (buffer pool).
- Read patterns: **cache-aside** (app loads on miss; the default), **read-through** (cache loads), **refresh-ahead**.
- Write patterns: **write-through** (cache and DB together), **write-back** (cache now, DB later; can lose data), **write-around** (DB only).
- On update, **delete the key** rather than overwrite it, and keep a TTL as a backstop.
- Failure modes: **stampede** (coalesce misses), **penetration** (cache negatives, Bloom filter), **avalanche** (jitter TTLs), **hot key** (replicate or split), losing the cache (never the only copy).
- A distributed cache shards keys with **consistent hashing**, replicates hot shards, and evicts with **LRU** (hash map + doubly linked list).
:::

## What is it

A **cache** keeps a copy of hot data somewhere faster than the source of truth, usually in memory instead of on a database. It cuts latency and database load, at the cost of staleness and another system to run. Caches live at every layer: the client (browser), a proxy or CDN, the server (Redis, Memcached, in-process) and the database (buffer pool).

## How does it work

The sections below cover why cache, where caches live, read patterns (cache-aside, read-through, refresh-ahead), write patterns (write-through, write-back, write-around), keeping cache and database in sync, failure modes, eviction, designing a distributed cache, and Memcached vs Redis.

## 1. Why cache?

> As load grows the database becomes the bottleneck. Keeping hot data in memory gives fast reads (**RAM is about 100,000x faster than a disk seek**) and offloads the database.

<iframe class="viz" src="/notes/viz/caching-and-distributed-caches/why-cache-diagram.html" title="Clients, a web service, a distributed cache and a data store" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/caching-and-distributed-caches/memory-ladder-diagram.html" title="The storage hierarchy and where a cache sits" loading="lazy"></iframe>

Other uses: precomputed expensive queries, user sessions, rate-limit counters, serving stale data when a dependency is down.

| Good fit | Poor fit |
| --- | --- |
| Read often, change rarely, tolerate brief staleness | Changes constantly, or must always be exact (balances, stock at checkout) |

## 2. Where caches live

<iframe class="viz" src="/notes/viz/caching-and-distributed-caches/cache-layers-diagram.html" title="Where caches live, from the client to the database" loading="lazy"></iframe>

| | Client-side | Proxy / CDN | Server-side |
| --- | --- | --- | --- |
| Saves | The whole network call | Origin work for everyone behind it | Database and compute work |
| Control | Lowest; server can only give hints | Medium; purge via proxy tools | Highest; invalidate centrally |
| Risk | Staleness you cannot fix | Leaking personal data in a shared cache | Another system to run; requests still reach the service |

**HTTP caching hints:** Cache-Control (max-age, private, no-store, no-cache), Expires, ETag with If-None-Match returning 304 Not Modified, and versioned URLs for assets (never need invalidation).

**Worked example, a product page**

- Browser: caches hashed JS and images for a year.
- CDN: caches the public product response for 60 s.
- Redis: holds the product record, deleted when the merchant edits it.
- Database buffer pool: keeps hot pages.

:::note
Each layer adds a staleness window you can state. The cart is private and never in a shared cache.
:::

## 3. Read patterns

**Cache-aside (lazy loading)**

- The application checks the cache, loads from the database on a miss, and fills the cache.
- Only requested data is cached; if the cache is down, reads fall back to the database (slower, not broken).
- Cold misses are slow; data may be stale until TTL or invalidation.

<iframe class="viz" src="/notes/viz/caching-and-distributed-caches/cache-strategies-steps.html" title="Cache read and write patterns, step by step" loading="lazy"></iframe>

:::caution[Naming trap]
SDI vol 1 calls this flow "read-through"; most sources call it cache-aside. Describe the flow and name it.
:::

**Read-through:** the app talks only to the cache, and the cache loads from the database on a miss. Simpler app code; the cache is now on the critical path.

**Refresh-ahead:** reload hot entries before they expire. Wasted work on keys not read again.

## 4. Write patterns

| Strategy | On write | Strength | Weakness |
| --- | --- | --- | --- |
| Write-through | Cache and DB synchronously | Cache and DB agree; read-your-writes | Slower writes; caches unread data |
| Write-back (write-behind) | Cache now, DB later in batches | Lowest latency; absorbs bursts; coalesces repeated writes | Data loss if cache dies before flush |
| Write-around | DB only; cache fills on next read | Does not flood cache with write-once data | First read after a write misses |

:::tip[Rule of thumb]
Write-through when users must see their write at once; write-back for loss-tolerant, write-heavy data (view counters, metrics); write-around for logs and uploads.
:::

- van Steen frames this as **coherence**: either **invalidate** other copies (cheap, but readers refetch) or **propagate** the new value (more traffic; worth it if copies are read often). Write-through needs one writer at a time to keep a single update order.

## 5. Keeping cache and database in sync

> The database and cache are two systems updated by two separate operations, not one transaction, so a crash or race between them leaves them disagreeing.

:::tip[Delete, do not update, on write]
With updates: A writes v1 to the DB, B writes v2, B sets cache to v2, A (slower) sets cache to v1. The cache holds v1 while the DB holds v2 until the TTL expires. With deletes, the next read reloads the current value.
:::

<iframe class="viz" src="/notes/viz/caching-and-distributed-caches/cache-update-race-steps.html" title="Why delete the cache key instead of updating it" loading="lazy"></iframe>

:::caution[A smaller race remains]
A reader that loaded the old value just before the write can put it back after the delete. Mitigate with a short TTL, or delete again after a short delay. For stronger guarantees, invalidate from the database change stream (CDC).
:::

**TTL is the safety net**

- Too short: constant database reloads.
- Too long: stale data and long-lived invalidation bugs.

## 6. Failure modes

| Problem | What happens | Defence |
| --- | --- | --- |
| Stampede (dogpile, thundering herd) | A hot key expires; thousands of misses hit the DB at once | Request coalescing (single-flight) or a lock so one request reloads; refresh-ahead; serve stale briefly |
| Penetration | Requests for non-existent keys always miss | Cache short-lived "not found"; Bloom filter; rate limit |
| Avalanche | Many keys share a TTL and expire together | Random jitter on TTLs |
| Hot key | One key overloads one cache node | Replicate the key, small in-process cache, split the key |
| Cache loss | All load suddenly hits the DB | Multiple nodes across zones, overprovision, never the only copy, DB-side limits |
| Cold cache | After restart everything misses | Warm the cache; ramp traffic |

<iframe class="viz" src="/notes/viz/caching-and-distributed-caches/cache-stampede-steps.html" title="A cache stampede, step by step" loading="lazy"></iframe>

## 7. Eviction and expiry

- **LRU** (least recently used): the common default. **LFU** (least frequently used): keeps long-term favourites. **FIFO**, **MRU** for special patterns. **TTL**: expire by age.
- Expiry can be **active** (a background sweep) or **passive** (checked on access); Redis does both.
- The eviction policy matters: in Grokking's example LRU gave a lower effective access time than MFU because of a better hit rate. Test with real workloads.

:::note[LRU implementation]
A hash map for O(1) lookup plus a doubly linked list ordered by recency; move to front on access, evict from the tail.
:::

<iframe class="viz" src="/notes/viz/caching-and-distributed-caches/lru-steps.html" title="An LRU cache, step by step" loading="lazy"></iframe>

## 8. Designing a distributed cache

**Requirements:** insert(key, value) and retrieve(key); low latency, horizontal scale, high availability, acceptable consistency, commodity hardware.

**Sharding:** spread keys across cache servers with **consistent hashing** and **virtual nodes**, so adding a server moves few keys.

**Dedicated vs co-located:** dedicated cache servers scale independently and serve many apps; co-located caches on app servers are cheaper but fail with the app.

<iframe class="viz" src="/notes/viz/caching-and-distributed-caches/dedicated-vs-colocated-diagram.html" title="Dedicated cache servers versus a cache co-located on each app host" loading="lazy"></iframe>

**High-level design:** a cache client library in each app server hashes the key to find the server; cache servers store data in RAM; a miss goes to the database.

<iframe class="viz" src="/notes/viz/caching-and-distributed-caches/distributed-cache-high-level-diagram.html" title="A distributed cache between the services and the persistence layer" loading="lazy"></iframe>

**Problems and fixes in the detailed design**

- **Clients do not know when servers change:** manual config files (painful) → a central config file → a **configuration service** (ZooKeeper-style) that monitors servers and pushes changes.
- **A failed server loses its shard:** add replicas per shard (one primary, two followers); replicas also spread hot-key reads. Synchronous replication nearby, async across datacenters.
- **Internal storage:** hash map plus doubly linked list for LRU.

<iframe class="viz" src="/notes/viz/caching-and-distributed-caches/cache-config-file-diagram.html" title="Cache clients reading the server list from a central config file" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/caching-and-distributed-caches/distributed-cache-detailed-diagram.html" title="A sharded, replicated cache with configuration and monitoring services" loading="lazy"></iframe>

**Evaluation**

- **Performance:** consistent hashing (O(log N) lookup), O(1) hash-map access, RAM storage, replication.
- **Scale:** add shards.
- **Availability:** replicas.
- **Consistency:** async replication favours performance over strict consistency; rejoining servers must sync before serving reads.

<iframe class="viz" src="/notes/viz/caching-and-distributed-caches/cache-goals-diagram.html" title="What a distributed cache is designed for" loading="lazy"></iframe>

## 9. Memcached vs Redis

| | Memcached | Redis |
| --- | --- | --- |
| Data | Strings only (serialise everything) | Strings, hashes, lists, sets, sorted sets, bitmaps, HyperLogLog, streams, geo |
| Threads | Multithreaded | Mostly single-threaded per instance |
| Persistence | None | RDB snapshots and AOF log |
| Replication and clustering | Client-side only; servers know nothing of each other | Built-in replication, Sentinel failover, Redis Cluster sharding |
| Extras | None | Transactions, Lua scripts, pub/sub, pipelining |
| Fit | Simple, read-heavy object caching | Caching plus counters, leaderboards, rate limits, queues, locks |

<iframe class="viz" src="/notes/viz/caching-and-distributed-caches/memcached-cluster-diagram.html" title="A client hashing keys across a Memcached cluster" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/caching-and-distributed-caches/redis-cluster-diagram.html" title="A Redis cluster: shards, each with a primary and replicas" loading="lazy"></iframe>

- Facebook ran Memcached between MySQL and the web tier (28 TB of RAM on 800+ servers in 2013, about 95% hit rate).
- Redis replication is asynchronous, so it is not strongly consistent. **Pipelining** sends many commands without waiting for each reply, saving round trips.

<iframe class="viz" src="/notes/viz/caching-and-distributed-caches/redis-pipelining-diagram.html" title="Redis pipelining sends several commands before waiting for replies" loading="lazy"></iframe>

## Why do we use it

- **The database becomes the bottleneck** as load grows. RAM is about 100,000x faster than a disk seek, so keeping hot data in memory gives fast reads and offloads the database.
- **Other uses:** precomputed expensive queries, user sessions, rate-limit counters, and serving stale data when a dependency is down.
- **Why cache-aside is the default:** only requested data is cached, and if the cache is down, reads fall back to the database (slower, not broken).
- **Why delete, not update, on write:** with concurrent writers the slower one can overwrite the cache with an older value. A delete makes the next read load the current database value.
- **The cost:** staleness, one more system to run, and new failure modes (stampede, penetration, avalanche, hot key).

## When do we use it

- **Good fit:** data that is read often, changes rarely and tolerates brief staleness.
- **Poor fit:** data that changes constantly or must always be exact, such as balances or stock at checkout.
- **Write-through** when users must see their write at once. **Write-back** for loss-tolerant, write-heavy data such as view counters and metrics. **Write-around** for logs and uploads.
- **Redis over Memcached** when you need data structures (sorted sets, counters, lists), persistence, replication with failover, Lua scripts or pub/sub. Memcached for simple, multithreaded string caching.
- **A stampede, penetration, avalanche or hot key** each has its own defence: coalesce misses, cache negatives and use a Bloom filter, jitter TTLs, and replicate or split the key.

## Where do we use it

- **Layers:** the browser caches hashed assets, a CDN or reverse proxy caches public responses, Redis or Memcached cache records and query results, and the database keeps hot pages in its buffer pool.
- **Interview designs:** news feed (post IDs per user), Ticketmaster (event details, not seat availability), URL shortener (hot redirects), leaderboards (Redis sorted sets) and sessions.
- **At scale:** Facebook ran Memcached between MySQL and the web tier, with 28 TB of RAM on 800+ servers in 2013 and about a 95% hit rate.
- **A distributed cache** shards keys with consistent hashing and virtual nodes, replicates shards, and tells clients about server changes through a configuration service.

## Example

**A product page, layer by layer.** The browser caches hashed JS and images for a year. The CDN caches the public product response for 60 s. Redis holds the product record, which is deleted when the merchant edits it. The database buffer pool keeps hot pages. Each layer adds a staleness window you can state, and the cart is private, so it is never in a shared cache.

**A read with cache-aside.** The app asks Redis for the product. On a hit it returns it. On a miss it queries the database, writes the result to Redis with a TTL (with some random jitter), and returns it. When the merchant edits the product, the app deletes the key, so the next read reloads the current value, and the TTL is the backstop.

**When a hot key expires** and thousands of requests miss at once, only one request reloads it and the others wait or get the slightly stale value, so the database does not fall over.

## 10. Where it shows up in interviews

:::tip[Say it in the interview]
"Cache-aside in Redis with a TTL, delete on update, jittered TTLs, coalesce misses on hot keys."
:::

- News feed (cache post IDs per user), Ticketmaster (cache event details, not seat availability), URL shortener (cache hot redirects), leaderboards (Redis sorted sets), sessions.
- Design a distributed cache: this page's section 8.

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · Describe cache-aside and its main weakness.</strong></summary>

**Answer:** The app checks the cache, loads from the database on a miss and populates the cache. Cold misses are slow and data may be stale until it expires or is invalidated.

</details>

<details><summary><strong>02 · A user updates their profile, reloads, and sees old data. The app uses cache-aside. What went wrong and how do you fix it?</strong></summary>

**Answer:** The database was updated but the cached copy was not, so it is served until the TTL expires. Delete the key on write (or write-through), keeping the TTL as a backstop.

</details>

<details><summary><strong>03 · Why delete the cache key on write rather than set the new value?</strong></summary>

**Answer:** With concurrent writers, the slower writer can overwrite the cache with an older value after the newer one, leaving it wrong until expiry. Deleting makes the next read load the current database value.

</details>

<details><summary><strong>04 · A page-view counter takes 50,000 increments per second. Which write strategy, and what risk do you accept?</strong></summary>

**Answer:** Write-back: increment in the cache and flush in batches, collapsing many writes into few. You accept losing unflushed increments if the cache node dies.

</details>

<details><summary><strong>05 · A hot key expires and the database falls over. Name the problem and three defences.</strong></summary>

**Answer:** A cache stampede. Coalesce concurrent misses so one request reloads (or use a lock), refresh hot keys before expiry, and serve slightly stale data while refreshing.

</details>

<details><summary><strong>06 · An attacker requests random non-existent IDs. Why does the cache not help, and what do you do?</strong></summary>

**Answer:** Missing keys are never cached, so every request reaches the database (penetration). Cache short-lived negative results, put a Bloom filter in front, and rate limit.

</details>

<details><summary><strong>07 · Why add random jitter to TTLs?</strong></summary>

**Answer:** Keys written together with the same TTL expire together and cause a burst of misses (avalanche). Jitter spreads expiries out.

</details>

<details><summary><strong>08 · How do you implement an LRU cache with O(1) get and put?</strong></summary>

**Answer:** A hash map from key to a node in a doubly linked list ordered by recency. On access, move the node to the front; on insert when full, remove the tail node and its map entry.

</details>

<details><summary><strong>09 · How do cache clients learn that servers were added or removed?</strong></summary>

**Answer:** A configuration service (ZooKeeper-style) monitors cache servers and pushes changes to clients, rather than editing config files by hand.

</details>

<details><summary><strong>10 · When would you choose Redis over Memcached?</strong></summary>

**Answer:** When you need data structures (sorted sets for leaderboards, counters, lists), persistence, replication with failover, Lua scripts or pub/sub. Memcached suits simple, multithreaded string caching.

</details>

<details><summary><strong>11 · What should never go in a shared CDN or proxy cache?</strong></summary>

**Answer:** Personalised or sensitive responses (carts, account pages). Mark them private or no-store, and include anything that varies the response in the cache key.

</details>

<details><summary><strong>12 · How do you make sure losing the cache does not take down the database?</strong></summary>

**Answer:** Run several cache nodes across zones with replicas, treat the cache as an optimisation (never the only copy), warm it after restarts, coalesce misses, and protect the database with connection and rate limits.

</details>

---

**Sources:** your Distributed Cache and Design Trade-offs (Client vs Server Caching; Cache-Aside vs Read-Through, Write-Through vs Write-Back) notes; System Design Interview vol 1, ch. 1; Building Microservices, ch. 11; van Steen, Distributed Systems, ch. 7.
