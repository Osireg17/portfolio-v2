---
title: Content Delivery Networks
description: How a CDN caches content near users, pull vs push, origin shield, routing users to an edge, keeping content fresh, and when a CDN is worth the cost.
sidebar:
  order: 6
---

:::note[Key points]
- A CDN is a set of geographically spread reverse proxies (**edge servers** in **PoPs**) that cache content close to users.
- It cuts latency (distance), origin load and bandwidth, absorbs traffic spikes and DDoS, and can keep serving cached content when the origin is down.
- **Pull CDN:** fetch from origin on first request, cache with a TTL. The default. **Push CDN:** pre-load content you know will be popular.
- Users reach a nearby edge via **DNS redirection** or **anycast**.
- Keep content fresh with **versioned (hashed) URLs**, TTLs and purges. Do not cache personalised responses in a shared cache.
- Worth it when the audience is spread out and content is large and cacheable. A falling hit ratio means paying for little benefit.
:::

## 1. The problem

Serving millions of users worldwide from one datacenter causes:

- **High latency:** <mark>propagation delay grows with distance and faster servers cannot fix it.</mark> Real-time apps want under 200 ms (VoIP under 150 ms). US East to West is ~63 ms round trip; US East to Africa ~226 ms.
- **Wasted bandwidth:** sending the same video to every user separately from the origin.
- **Origin as bottleneck and single point of failure.**

*Diagram: users in North America, Europe and Africa all connect across the internet to a single origin datacenter. Round-trip latency grows with distance, and every request lands on the same origin.*

## 2. What a CDN does for a request

*Diagram: with a CDN, users connect to a nearby edge server instead. The edge talks to the origin only when it does not already hold the content.*

<iframe class="viz" src="/notes/viz/content-delivery-networks/cache-path-steps.html" title="CDN cache hit and miss step by step" loading="lazy"></iframe>

*Interactive: the path of one image request through a user, an edge server, an origin shield (parent cache) and the origin. User A in Lagos causes a miss at the edge, a miss at the shield, and a fetch from the origin (236 ms), filling both caches. User B in Lagos then hits the edge (10 ms). User C in London misses at their own edge but hits the shield (84 ms) without touching the origin. When the TTL expires the edge revalidates with If-None-Match and gets a cheap 304. A final free-play lets you pick London, New York or Lagos, request the image, purge all caches, and see which layer answers and the latency.*

*Sequence: User A requests image.png from the CDN domain; the nearest edge has no copy, fetches it from the origin, which returns the image and a TTL; the edge returns it to A and keeps it until the TTL. User B requests the same image and is served from the edge cache.*

- Assets use a CDN domain. On a miss, the edge fetches from the **origin** (web server or object storage such as S3) and caches it for the TTL.
- Content types: **static** (images, CSS, JS, video segments, the main use) and **dynamic** (generated per request; needs careful cache rules or is passed through uncached). Streaming video is delivered as cacheable segments (HLS, DASH), so it is not really dynamic.

## 3. Components

- **Routing system:** picks a suitable PoP by network distance, load and health, not just geography.
- **PoP (point of presence):** a physical site, often in a carrier-neutral datacenter, where the CDN terminates traffic.
- **Edge (proxy) servers:** serve cached content from RAM (hot) and SSD/HDD (cold).
- **Scrubber servers:** filter malicious traffic during DDoS.
- **Distribution system:** pushes content to edges.
- **Origin:** source of truth for content not yet cached.
- **Management system:** latency, load, hit ratio, billing.

*Diagram: the CDN components and how they connect. The origin publishes content to the distribution system, which feeds the edge proxy servers in each PoP. Clients ask the routing system for an edge, their traffic passes through scrubber servers, and edges report metrics to the management system.*

:::note[Workflow]
1. The origin tells the routing system which URL namespaces the CDN serves, and publishes content to the distribution system.
2. Clients ask the routing system for a good edge.
3. Traffic is scrubbed.
4. The edge serves a hit, or fetches a miss (from a parent cache before the origin).
5. Edges report metrics back.
:::

## 4. Push vs pull

| | Pull CDN | Push CDN |
| --- | --- | --- |
| How | Edge fetches from origin on first request, caches for TTL | Origin proactively sends content to edges |
| Best for | Most public, cacheable content (default) | Content known to be popular ahead of time (a big video release) |
| Drawback | First request is slow (cold miss) | Wasteful for content that changes often or is rarely requested |

*Diagram (pull): on the first request the edge fetches from the origin and stores a copy, and later requests are answered from the edge.*

*Diagram (push): the origin sends content to the edges ahead of time, so the first request is already a hit.*

## 5. Multi-tier caching and origin shield

Edges form a tree: <mark>on a miss an edge asks a **parent (mid-tier) cache** before the origin.</mark>

- Retains long-tail content shared across edges and raises hit ratio.
- Protects the origin from many edges missing at once (**origin shield**).
- Each edge knows several parents for failover.

*Diagram: a tree of caches. Many edge servers at the leaves each point to a parent cache, and the parents point to the origin at the root. The interactive above shows the edge, shield and origin path.*

:::caution[Catch]
More PoPs is not always better. Splitting traffic across more caches lowers each one's hit ratio.
:::

## 6. Getting users to a nearby edge

- **DNS redirection:** <mark>the CDN's DNS returns a suitable PoP address (most common; Akamai).</mark> It sees the resolver's location, not the user's.
- **Anycast:** all edges share one IP; BGP routing delivers each user to the nearest (Cloudflare).
- **Client multiplexing:** client gets a list and picks; it cannot see server load.
- **HTTP redirection:** origin redirects to a nearby edge; simple but costs a round trip.

*Diagram: the four ways a client can be sent to an edge. DNS redirection answers the lookup with a PoP address; anycast advertises one address from every PoP; client multiplexing hands the client a list of edges to choose from; HTTP redirection has the origin answer with a redirect to a nearby edge.*

## 7. Keeping content consistent

:::tip[Versioned URLs (the cleanest approach)]
Put a content hash or version in the URL (app.3f9a.js). A new version is a new URL, so no edge has it cached; old versions can have very long TTLs.
:::

<iframe class="viz" src="/notes/viz/content-delivery-networks/fresh-content-steps.html" title="Shipping a new bundle through a CDN" loading="lazy"></iframe>

*Interactive: you deploy a new JavaScript bundle. With the same URL and a long TTL, edges keep serving v1 for up to a day. A purge fixes it but is an extra step that can be forgotten. A hashed URL (app.3f9a.js) is a miss everywhere, so users get v2 at once and the URL can have a year-long TTL. A final free-play lets you choose same URL, same URL plus purge, or hashed URL, pick a TTL of 1 minute, 1 hour or 1 day, and press Deploy v2 to see how long users stay stale and how many revalidations 50 edges send to the origin.*

- **TTL:** serve until expiry, then revalidate (ETag / If-None-Match returns 304 if unchanged). Long TTL = high hit ratio but staleness; short TTL = fresher but more origin load.
- **Purge/invalidation API:** remove objects before expiry when you must.
- **Periodic polling** by edges, or **leases** where the origin promises to notify edges of changes for a period.
- **stale-while-revalidate / stale-if-error:** serve slightly stale content while refreshing, or when the origin is down.

## 8. Dynamic content at the edge

- Edge compute (serverless functions at the edge) can personalise by location or resize images without hitting the origin.
- **Edge Side Includes:** cache the static parts of a page and fill in the changing fragments.

:::danger[Never cache personalised responses in a shared cache]
(or vary on the right headers). Banking dashboards can still route through the CDN for TLS and DDoS protection, uncached.
:::

## 9. Deployment and models

- **Inside ISPs (enter deep):** many small clusters close to users (Akamai, Netflix). Lower latency, more operational work.
- **Near IXPs (bring home):** fewer, larger clusters at interconnection points (Google). Simpler.
- **CDN as a service** (Cloudflare, CloudFront, Akamai): cheap to start, global, less control.
- **Private CDN** (Netflix Open Connect): appliances inside ISPs, ~95% hit ratio, custom TCP and HTTP tuning. Only worth it at enormous scale.

*Diagram: the two deployment models. Enter deep places many small CDN clusters inside user ISP networks; bring home places fewer, larger clusters at internet exchange points that ISPs connect to.*

## 10. Is it worth it?

> **Value ≈ hit ratio × latency saved × traffic, minus cost.**

- **Benefits:** latency, origin offload, availability for cached content during origin outages, spike and DDoS absorption, TLS at the edge.
- **Costs:** you pay per byte transferred, so rarely requested assets are not worth caching; TTL tuning; a fallback plan if the CDN fails; invalidation for unpredictable changes; one more debugging layer; vendor lock-in.

| Situation | Choice |
| --- | --- |
| Global audience, video or large images | CDN |
| Marketing site with hashed assets, one region | Optional; cheap, helps with spikes |
| Internal tool in one office | Direct |
| Per-user banking data | Direct for data (optionally via CDN uncached); CDN for static files |
| Rarely downloaded archives | Object storage directly |
| Viral public content | CDN |

:::note[Measure]
p95/p99 delivery latency, hit ratio and origin bytes, not just distance.
:::

## 11. Where it shows up in interviews

- YouTube, Netflix, Instagram, Dropbox downloads: media in blob storage, served via CDN.
- Static web assets for any consumer product.

:::tip[Say it in the interview]
"Users are global and most bytes are images and video, so the CDN pays off: hashed URLs with long TTLs for assets, personalised API calls to the origin, and a fallback to the origin if the CDN fails."
:::

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · Name three problems a CDN solves.</strong></summary>

**Answer:** Latency from distance, repeated load and bandwidth on the origin, and the origin being a bottleneck or single point of failure (plus absorbing spikes and DDoS).

</details>

<details>
<summary><strong>02 · Pull vs push CDN: when would you push?</strong></summary>

**Answer:** When you know content will be popular before anyone requests it, such as a major video release, so the first viewers do not hit cold caches. Pull is the default for everything else.

</details>

<details>
<summary><strong>03 · You deploy a new JavaScript bundle but some users still get the old one. How should you have shipped it?</strong></summary>

**Answer:** With a versioned (content-hashed) filename. A new name is a cache miss everywhere, so users get the new file immediately, and old versions can keep long TTLs.

</details>

<details>
<summary><strong>04 · What does an origin shield or mid-tier cache do?</strong></summary>

**Answer:** Edges that miss ask a shared parent cache before the origin, so many simultaneous misses become one origin request and long-tail content is retained across edges.

</details>

<details>
<summary><strong>05 · How do DNS redirection and anycast route users to nearby edges?</strong></summary>

**Answer:** DNS redirection returns the address of a suitable PoP based on the resolver's location and load. Anycast announces one IP from every PoP and lets BGP deliver packets to the nearest.

</details>

<details>
<summary><strong>06 · What is the trade-off in choosing a CDN TTL?</strong></summary>

**Answer:** Long TTLs give high hit ratios and less origin load but serve stale content longer. Short TTLs keep content fresh but send more traffic to the origin.

</details>

<details>
<summary><strong>07 · Why must you be careful caching API responses at the CDN?</strong></summary>

**Answer:** A personalised response cached in a shared cache could be served to other users. Only cache public responses, or vary the cache key correctly and mark private responses as uncacheable.

</details>

<details>
<summary><strong>08 · Can a CDN keep a site up when the origin is down?</strong></summary>

**Answer:** Partly: cached objects can still be served if freshness rules or stale-if-error allow it. Cache misses and uncacheable requests still need the origin.

</details>

<details>
<summary><strong>09 · When is a CDN not worth it?</strong></summary>

**Answer:** When users are near the origin (an internal tool), when content is rarely requested so the hit ratio is low, or when responses are personalised and cannot be cached. You pay transfer costs without the savings.

</details>

<details>
<summary><strong>10 · Why did Netflix build its own CDN?</strong></summary>

**Answer:** At its traffic volume, commercial CDN costs were high, and running appliances inside ISPs gave more control over performance, TCP tuning and content security, with about a 95% hit ratio.

</details>

---

**Sources:** your Content Delivery Network and Design Trade-offs (CDN vs Direct Serving) notes; System Design Interview vol 1, ch. 1; van Steen, Distributed Systems, ch. 7.
