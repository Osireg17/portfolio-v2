---
title: Latency, Geography and Multi-Region Design
description: Latency versus throughput and why latency explodes near capacity, tail latency and fan-out, the physics of distance, regions and zones, data locality, regional partitioning and active-passive versus active-active.
sidebar:
  order: 2
---

:::note[Key points]
- **Latency** = time for one request; **throughput** = work per second. Latency explodes near capacity: R = S / (1 − U), so 90% utilisation means 10x the service time.
- Measure p95/p99; fan-out makes tails worse.
- Light in fibre costs ~1 ms round trip per 100 km; New York–London has a ~56 ms floor. The only fix for distance is **locality**.
- Three ways to scale out: **hide latency** (async, client-side work), **partition**, **replicate and cache**.
- Regions contain several **availability zones**. Keep app servers and their database in the same region.
- **Regional partitioning** (ride hailing by city) keeps requests local and contains failures; global data needs replication.
:::

## 1. Latency vs throughput

- **Latency:** how long one request takes, as the user feels it.
- **Throughput:** requests, queries or messages per second.

> A system can answer quickly and still fall over at peak, or carry huge volume while every request is slow. Latency problems under load are usually throughput problems.

:::note[Why latency explodes near capacity]
Single-queue model, service time S, utilisation U: **R = S / (1 − U)**
:::

| Utilisation | Response time |
| --- | --- |
| 50% | 2 × S |
| 80% | 5 × S |
| 90% | 10 × S |
| 95% | 20 × S |
| 99% | 100 × S |

:::tip
The curve is flat then nearly vertical, so **headroom is not waste** and autoscaling must trigger well before the knee.
:::

<iframe class="viz" src="/notes/viz/latency-geography-and-multi-region-design/latency-utilisation-steps.html" title="Why latency explodes near capacity" loading="lazy"></iframe>

:::caution[Percentiles]
At 10M requests a day, a 2 s p99 means 100,000 slow requests a day. If a page calls 10 services in parallel and each is slow 1% of the time, about **10% of page loads** hit a slow call.
:::

<iframe class="viz" src="/notes/viz/latency-geography-and-multi-region-design/tail-latency-steps.html" title="Tail latency and fan-out" loading="lazy"></iframe>

**Where the time goes**

```txt
total = DNS + TCP setup + TLS setup + request transit
      + server work (logic + cache + database + downstream calls)
      + response transit + client rendering
```

| Cause | Fix |
| --- | --- |
| Distance | CDN, regional deployments, geo DNS |
| Slow queries | Indexes, caching, read replicas, search index |
| Chatty service calls | Batch, parallelise, aggregate (BFF), co-locate |
| Connection setup | Keep-alive, pools, HTTP/2 |
| Cold starts | Keep instances warm on the hot path |

**Rough round trips**

| Path | Round trip |
| --- | --- |
| Same datacenter | < 1 ms |
| Between zones | 1–2 ms |
| Across a continent | 60–80 ms |
| Across an ocean | 80–150+ ms |

## 2. Three dimensions and three techniques

| Dimension | Scales if | Breaks first |
| --- | --- | --- |
| Size | More users and resources without slowing | A centralised service |
| Geography | Users far apart do not notice the delay | Chatty synchronous request-reply designed for a LAN |
| Administration | Spans organisations and stays manageable | Conflicting policies and trust |

**Scaling-out techniques (van Steen):**

1. **Hide communication latency:** do not wait; use async calls or move work to the client (validate forms in the browser).
2. **Partition and distribute:** DNS zones, shards.
3. **Replicate and cache:** copies near users; the cost is keeping them consistent. The owner creates replicas; the consumer creates caches.

<iframe class="viz" src="/notes/viz/latency-geography-and-multi-region-design/scale-out-diagram.html" title="Two ways to cope with load and distance, and three ways to scale out" loading="lazy"></iframe>

:::caution
A design with many synchronous calls per operation works in one datacenter (hundreds of microseconds) and falls apart across regions (hundreds of milliseconds).
:::

## 3. Regions, zones and data locality

- A **region** has several **availability zones**: separate datacenters close together, so one building failing does not take the region down. Spread replicas across zones.

:::tip
**Data locality:** keep data close to the code that uses it, and both close to the user.
:::

<iframe class="viz" src="/notes/viz/latency-geography-and-multi-region-design/data-locality-steps.html" title="Data locality: app and database in the same region" loading="lazy"></iframe>

**Getting users to the right region:** geographic or latency-based DNS, anycast, and CDNs for cacheable content (see [Content Delivery Networks](/notes/system-design/networking-and-apis/content-delivery-networks/)).

<iframe class="viz" src="/notes/viz/content-delivery-networks/cache-path-steps.html" title="How a request travels through the CDN cache tree" loading="lazy"></iframe>

## 4. Keeping copies fresh across distance

**What to send when data changes**

| Propagate | Cost | Fits |
| --- | --- | --- |
| An invalidation notice | Smallest | Many updates per read |
| The new data | Largest | Many reads per update |
| The operation | Small, but every copy re-executes | Compact operations |

**Push vs pull**

- Push suits copies with many readers (edges); pull suits copies with few (a browser).
- **Leases** combine them: the origin pushes for a limited time, after which the copy polls or renews.

**Caching dynamic content at the edge:** full replication, partial replication, content-aware caches (by query template) or content-blind caches (by query hash). All send updates to the origin. It only pays when reads far outnumber writes.

## 5. Regional partitioning

> When data is naturally local, split by geography.

- Ride hailing: a rider in one city is never matched with a driver in another, so each region has its own services and database.
- Short paths, small datasets, and a failure in one region does not touch others.

:::caution[Still to address]
Users who travel, global data (accounts, payments), and whether cross-region replication is synchronous (consistent, slow) or asynchronous (fast, stale).
:::

<iframe class="viz" src="/notes/viz/latency-geography-and-multi-region-design/regional-partitioning-diagram.html" title="Regional partitioning: each region has its own services and database, with global data replicated asynchronously" loading="lazy"></iframe>

## 6. Multi-region patterns

|  | Active-passive | Active-active |
| --- | --- | --- |
| How | One region serves; another stands by with replicated data | Every region serves traffic |
| Pros | Simpler | Lowest latency, best availability |
| Cons | Failover takes time; recent async writes may be lost | Needs write-conflict handling (home region per user, multi-leader with CRDTs, or Spanner) |

- Netflix runs active-active across regions and practises evacuating a region (SDI vol 1).
- **Region failure:** DNS or a global load balancer shifts traffic; the surviving regions must have capacity for the extra load; data written only in the failed region since the last replication may be missing until it returns.

<iframe class="viz" src="/notes/viz/latency-geography-and-multi-region-design/multi-region-failover-steps.html" title="Active-passive and active-active when a region fails" loading="lazy"></iframe>

## 7. Where it shows up in interviews

- Any global product: CDN for static content, regional deployments, geo-DNS.
- Uber, Lyft, delivery apps: regional partitioning.
- "What if a whole region goes down?" Active-active or failover, capacity headroom, async replication lag.

:::tip[Say it in the interview]
"Physics sets a floor of about 56 ms across the Atlantic, so the fix is locality: a CDN for cacheable content and regional data for the rest."
:::

:::danger[Common mistake]
Application servers in one region, database in another.
:::

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · Using R = S / (1 − U), what happens to response time going from 80% to 95% utilisation?</strong></summary>

**Answer:** It goes from 5 times the service time to 20 times. That is why you keep headroom and autoscale before the knee.

</details>

<details><summary><strong>02 · What is the minimum round trip New York–London, and why can't you engineer it away?</strong></summary>

**Answer:** About 56 ms: light in fibre covers roughly 100 km per millisecond of round trip over ~5,600 km. Only moving data closer (CDN, regional copies) helps.

</details>

<details><summary><strong>03 · Name the three techniques for scaling out.</strong></summary>

**Answer:** Hide communication latency (async, client-side work), partition and distribute, and replicate and cache.

</details>

<details><summary><strong>04 · Why is putting app servers in New York and the database in Los Angeles a mistake?</strong></summary>

**Answer:** Every query pays tens of milliseconds, and a request with many queries pays it many times. Keep the database in the same region as the code that uses it.

</details>

<details><summary><strong>05 · Why does regional partitioning suit ride hailing?</strong></summary>

**Answer:** Matching is always local, so each region serves requests entirely within itself: lower latency, smaller datasets, and failures stay contained.

</details>

<details><summary><strong>06 · Active-active vs active-passive multi-region?</strong></summary>

**Answer:** Active-active serves from all regions (low latency, high availability) but needs write-conflict handling. Active-passive keeps a standby region (simpler) but failover takes time and may lose recent asynchronous writes.

</details>

<details><summary><strong>07 · When should a replica be sent invalidations rather than the new data?</strong></summary>

**Answer:** When data changes more often than it is read, so shipping values that will be overwritten before anyone reads them would waste bandwidth.

</details>

<details><summary><strong>08 · A whole region fails. What must already be true for the others to absorb its traffic?</strong></summary>

**Answer:** Data must already be replicated there, routing (DNS or global load balancer) must shift traffic automatically, and the remaining regions need spare capacity for the extra load.

</details>

---

**Sources:** your Networking Essentials (section 4: latency, scaling, geography) notes; van Steen, Distributed Systems, ch. 1 and 7; System Design Interview vol 1, ch. 1; DDIA ch. 1 and 5.
