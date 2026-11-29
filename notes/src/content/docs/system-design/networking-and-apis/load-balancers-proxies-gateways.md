---
title: "Load Balancers, Reverse Proxies and API Gateways"
description: Client-side vs dedicated load balancing, global and local balancing, L4 vs L7, algorithms, health checks, sticky sessions, redundancy, forward and reverse proxies, and API gateways.
sidebar:
  order: 5
---

:::note[Key points]
- Horizontal scaling needs something to decide which server gets each request: the client itself (client-side balancing) or a dedicated load balancer.
- **L4** balances connections by IP and port: fast, good for WebSockets and non-HTTP. **L7** balances requests by path, header or cookie: TLS termination, auth, routing. L7 is the default for HTTP.
- Algorithms: round robin (default), weighted, least connections (long-lived connections), IP hash (affinity), consistent hashing (caches and shards).
- Health checks remove dead servers; keep them shallow. The load balancer itself must be redundant (active-active or active-passive, across zones).
- A load balancer, CDN edge, API gateway and sidecar are all **reverse proxies** with different jobs.
- **API gateway:** one front door for many services (routing, auth, rate limits, aggregation). Keep business logic out of it; use a **BFF** per client type.
:::

## 1. Where the routing decision lives

*Diagram: vertical scaling replaces a small server with a large server. Horizontal scaling puts a load balancer in front of three servers.*

**Client-side load balancing: the client holds the server list (from a service registry) and picks one.**

- No extra hop, no middle box to scale or fail. Every client must learn about membership changes.
- Examples: Redis Cluster clients hash the key and go straight to the right node; gRPC has it built in; DNS returning several addresses.
- Works for a few clients you control (internal services, database drivers) or very many clients where slow updates are fine (DNS).

*Diagram (interactive in Notion): several clients each hold a server list from a registry and pick a server directly, with no balancer in between.*

**Dedicated load balancer**

- Clients know one address: a **virtual IP**, which maps to a group of servers rather than one machine.
- The load balancer knows the fleet.
- <mark>One extra hop buys instant membership changes, health checks and routing control.</mark>

## 2. Global and local load balancing

- **<mark>GSLB (global server load balancing): spreads traffic across datacenters by user location and datacenter health, and fails over a whole zone or region. Local load balancers report health up to it.</mark>**
- **DNS** is the simplest GSLB: return several addresses, rotated. Limits: resolvers and ISPs cache one answer (uneven spread), no awareness of crashed servers until TTL expiry, small response size, and clients may pick any address.
- **Local load balancing** inside each datacenter fixes these, acting as a reverse proxy behind a VIP.

*Diagram: DNS or a global balancer directs users to one of several datacenters; inside each datacenter a local load balancer sits behind a virtual IP in front of the servers.*

**Redirecting clients between sites**

| Technique | Reach | Visible to client | Limits |
| --- | --- | --- | --- |
| Connection handoff | One cluster | No | Does not work across wide-area networks |
| DNS redirection | Global | No | Per hostname; sees the resolver's address; TTL speed |
| HTTP redirection | Global | Yes | Extra round trip; redirected URL can be bookmarked |

> **Anycast:** one IP announced from many sites; BGP picks the nearest. The other common global technique, used by CDNs and DNS root servers.

## 3. Layer 4 vs Layer 7

|  | Layer 4 | Layer 7 |
| --- | --- | --- |
| Sees | IPs and ports | Full request: path, headers, cookies |
| Balances | Connections | Requests |
| Connection handling | Client connection pinned to one backend | Terminates client connection, opens its own to backends |
| Routing | Cannot use request content | By path, host, header, cookie |
| Extras | Few | TLS termination, auth, rate limiting, compression, retries |
| Cost | Very fast, little CPU | More CPU per request |
| Best for | WebSockets, non-HTTP, raw throughput | HTTP APIs (most traffic) |

<iframe class="viz" src="/notes/viz/load-balancers-proxies-gateways/l4-vs-l7-steps.html" title="Layer 4 vs Layer 7 load balancing" loading="lazy"></iframe>

*Interactive: a client sends /api, /static and /search. Through a Layer 4 balancer the connection is pinned to one backend for its lifetime, so all three requests land on the same server and the path is never read. Through a Layer 7 balancer, which terminates the connection and reads each request, /api goes to the API servers, /static to the static servers and /search to the search servers. A last step lets you switch layers, send requests and open new connections.*

**Where the response travels**

- **In-path** balancers rewrite addresses both ways, so every response byte crosses them.
- **<mark>Direct server return:</mark>** <mark>the server replies straight to the client; the balancer only sees inbound traffic.</mark> Pays off when responses are much bigger than requests (video).

**Tiers in a large datacenter**

- Tier 0: DNS across datacenters.
- Tier 1: ECMP routers split traffic across tier 2.
- Tier 2: L4 balancers, consistent hashing on source IP so a connection keeps its path.
- Tier 3: L7 balancers terminate TLS, read the URL and route to app servers, health check, rate limit.

*Diagram: the tiers stacked from the internet down to the application servers, from DNS and ECMP routers through L4 balancers to L7 balancers.*

## 4. Algorithms

| Algorithm | Picks | Use when |
| --- | --- | --- |
| Round robin | Next in turn | Stateless, similar servers (default) |
| Random | Any | As above, no shared counter |
| Weighted round robin | By assigned capacity | Mixed hardware, canary releases |
| Least connections | Fewest open connections | Long-lived connections (SSE, WebSocket) |
| Least response time | Fastest recent responder | Uneven backend performance |
| IP hash | Hash of client IP | Simple affinity (L4) |
| URL hash | Hash of path | Send content types to specific servers (L7) |
| Consistent hashing | Key onto a ring | Caches and shards, few keys move on change |

- **Static** algorithms ignore live load; **dynamic** ones use health and load data, cost more, and balance better under uneven load.

:::caution[Catch]
Round robin and random give a new server its share immediately, but with long-lived connections they leave old servers overloaded. Use least connections.
:::

**Consistent hashing**

- Sends the same key to the same server and moves few keys when servers join or leave.
- Virtual nodes spread ownership evenly.
- A single hot key can still overload its server. Details on Partitioning and Consistent Hashing.

*Diagram (interactive in Notion): servers placed on a hash ring; each key goes to the next server clockwise, so adding or removing a server only moves the keys next to it.*

<iframe class="viz" src="/notes/viz/load-balancers-proxies-gateways/algorithms-steps.html" title="Load balancing algorithms" loading="lazy"></iframe>

*Interactive: three servers receive long-lived connections. Round robin deals one request to each server in turn, which works when servers are equal but leaves old servers overloaded when a new server joins. Least connections sends new requests to the emptiest server so the new one catches up. A failed health check removes a server from rotation. Hashing on the client pins each client to one server, which unbalances load and moves users when a server fails. A last step lets you choose the algorithm, add old load, fail servers and send requests from clients A, B and C.*

## 5. Health checks, sticky sessions, stateful vs stateless balancers

> **Health checks** make the fleet highly available: probe each server, stop sending traffic to failures, bring them back on recovery.

- **TCP check: process is listening. HTTP check: the app answers its health endpoint.**
- Tune interval, failures to mark down, successes to bring back.

:::caution[Keep health endpoints shallow]
A check that calls the database can remove every server at once during a brief database blip.
:::

*Diagram: clients reach a load balancer. Servers 1 and 2 are healthy and receive traffic; Server 3 fails its health check and receives none.*

**Sticky sessions**

- Pin a user to one server (cookie or IP hash) for in-memory session state.
- They unbalance load and make losing a server visible.
- <mark>Prefer moving state to a shared store.</mark>

| Balancer | How it routes consistently | Trade-off |
| --- | --- | --- |
| Stateful | Keeps a session table | Must share the table between balancers |
| Stateless | Hashing | Lighter, easier to scale |

*Diagram: a stateful balancer holding a session table that maps each client to a server, compared with a stateless balancer that computes the server from a hash of the client.*

## 6. The load balancer as a single point of failure

- Run at least two, in different zones.
- **<mark>Active-active:</mark>** <mark>both carry traffic, spread by DNS, anycast or ECMP.</mark> Uses all capacity; needs consistent config; a failure drops that instance's connections unless state is shared.
- **<mark>Active-passive:</mark>** <mark>a standby takes over the VIP when health checks fail. Simpler; standby capacity is idle; failover takes time.</mark>
- Neither guarantees zero downtime: detection, routing convergence and connection state all matter.

:::tip[Say it in the interview]
"We use a managed cloud load balancer, which is already redundant across zones."
:::

*Diagram (interactive in Notion): two load balancers in different zones, either both active or one on standby, and what happens to traffic when one fails.*

**Implementations:** software (NGINX, HAProxy, Envoy), cloud (AWS ALB for L7, NLB for L4), hardware appliances for extreme throughput.

*Diagram: examples of software, cloud and hardware load balancer products.*

## 7. Inside each server

A load balancer spreads connections across machines; each machine still serves many at once.

| Model | Strength | Weakness |
| --- | --- | --- |
| Single thread, blocking | Simplest code | Everyone waits on one slow call |
| Thread or process per request (pool) | Sequential code, real parallelism | Memory per worker; pool size caps concurrency |
| Event-driven (non-blocking) | Huge numbers of open connections | Harder to write; must never block |

- Proxies, load balancers and WebSocket gateways are usually event-driven (NGINX).

:::caution[How thread-pool servers fail]
One dependency slows down, every worker blocks on it, the pool is exhausted, and even unrelated requests fail. Bulkheads and timeouts prevent this (see Timeouts, Retries, Circuit Breakers and Bulkheads).
:::

*Diagram (interactive in Notion): a dispatcher hands incoming requests to a pool of workers; when workers block on a slow call, the pool fills and new requests wait.*

## 8. Forward and reverse proxies

> The difference is whose side the proxy is on.

*Diagram: Client A and Client B go through a forward proxy to the internet. On the other side, the internet reaches a reverse proxy, which forwards to Server 1 and Server 2.*

|  | Forward proxy | Reverse proxy |
| --- | --- | --- |
| Stands in front of | Clients | Servers |
| Hides | The client from the server | The servers from the client |
| Run by | Client's organisation or ISP | Service owner |
| Goals | Policy, anonymity, shared caching | Load balancing, TLS offload, caching, security, routing |
| Examples | Corporate web proxy | NGINX, HAProxy, Envoy, Varnish, CDN edge |

A **reverse proxy** is a server that sits in front of one or more backend web servers, acting as an intermediary that accepts client requests and forwards them to the appropriate origin server.

**The reverse proxy family:**

1. load balancer (spreads traffic over identical instances),
2. CDN edge (caches near users),
3. API gateway (understands the API, applies auth and routing across services),
4. service mesh sidecar (proxy beside each service for service-to-service calls).
5. A caching reverse proxy such as Varnish can cache HTTP for several services with no code changes (Building Microservices).

:::danger[Proxy pitfalls]
- An extra hop; a single point of failure unless replicated.
- Plain text behind TLS termination unless re-encrypted.
- Backends lose the client's address: pass X-Forwarded-For, and trust it only from your own proxy.
- Risk of caching personalised responses.
- A cold cache floods the origin: use request coalescing.
:::

## 9. API gateway

The single front door to a system of many services.

*Diagram: web, mobile and partner clients reach a load balancer, which sends traffic to an API gateway fleet. The gateway calls the order, user and catalog services.*

**Problems it solves**

- <mark>Clients would otherwise need every service's address, protocol and auth.</mark>
- One screen would need many chatty calls (expensive on mobile).
- Auth, quotas and logging would be rebuilt in every service.

:::note[What it does]
- Routing (path, method, version, header) and versioned or canary routing.
- Aggregation: one call fans out and merges.
- Authentication and API keys; rate limiting and validation.
- TLS termination and protocol translation (REST outside, gRPC inside).
- Observability: logs, metrics, trace IDs.
:::

**Load balancer vs gateway**

|  | Load balancer | API gateway |
| --- | --- | --- |
| Decides | Which instance of this service? | Which service, and is this caller allowed? |
| Understands | Connections or requests, server health | Routes, callers, plans, versions |
| Features | Algorithms, health checks, failover, TLS | Auth, quotas, aggregation, transformation |

<mark>They are complementary: a load balancer sits in front of the gateway fleet and each service pool.</mark>

### API Gateway vs Direct Exposure

**Advantages of an API Gateway:**

- **Centralised authentication and rate limiting:** Provides a single place to enforce security policies and control traffic.
- **Stable interface:** Clients don't need to know about changes to internal services, making service migrations easier.
- **Fewer client round trips:** Can aggregate responses from multiple services into a single request.

**Disadvantages of an API Gateway:**

- **Additional latency:** Introduces an extra network hop between clients and backend services.
- **Single point of failure:** If the gateway goes down, multiple services may become inaccessible unless redundancy is implemented.
- **Operational overhead:** Adds another component that needs to be deployed, scaled and monitored.

**Direct Exposure:** Avoids the additional gateway hop and infrastructure but requires clients to communicate with services individually, potentially duplicating authentication and rate-limiting logic.

:::tip[Rule of thumb]
Gateway at the public edge; direct calls or a service mesh between internal services.
:::

:::danger[The thick gateway anti-pattern (Building Microservices)]
A gateway that accumulates logic becomes owned by a separate team and another place every change must land.
:::

> Prefer **backends for frontends (BFF)**: one backend per UI (web, iOS, partner API), owned by that UI's team, holding only experience-specific aggregation and shaping. Business logic stays in the services.

**Making the gateway safe to depend on**

- Stateless, many instances across zones.
- Rate-limit counters in a shared store.
- Timeouts, retries and circuit breakers on every downstream call, so one slow service cannot exhaust its threads.
- Version and roll out route changes carefully.

## 10. Choosing in an interview

*Decision tree: do you control the clients? If yes (internal services), use client-side balancing with a registry. If no, are there long-lived connections? Plain HTTP means Layer 7 with round robin; SSE or long polling means Layer 7 with least connections; WebSocket means Layer 4 with least connections.*

- Public HTTP API, stateless servers: L7, round robin.
- WebSockets: L4, least connections, plus a separate connection registry.
- Internal calls: client-side balancing or a service mesh.
- Across regions: DNS with geo or latency routing, or anycast.
- Caches and shards: consistent hashing, usually in the client.

:::danger[Common mistakes]
- Drawing more servers without saying how traffic reaches them.
- Round robin in front of long-lived connections.
- Sticky sessions instead of shared state.
- Forgetting the balancer itself needs redundancy.
- Treating DNS rotation as a full load balancer.
:::

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · When is client-side load balancing a good fit?</strong></summary>

**Answer:** When you control a small number of clients (internal services, database drivers, gRPC) or have huge numbers of clients that can tolerate slow updates (DNS). It removes a hop and a box that could fail.

</details>

<details>
<summary><strong>02 · Give two reasons to choose an L7 load balancer and one reason to choose L4.</strong></summary>

**Answer:** L7 can route by path or header and can terminate TLS and apply auth or rate limits. L4 is faster and suits long-lived connections such as WebSockets or non-HTTP protocols.

</details>

<details>
<summary><strong>03 · Why is round robin a poor choice in front of WebSocket servers?</strong></summary>

**Answer:** Connections last a long time, so when a new server is added it gets no existing connections and old servers stay overloaded. Least connections spreads new connections to the emptiest server.

</details>

<details>
<summary><strong>04 · Why should health checks be shallow?</strong></summary>

**Answer:** If the health check calls a shared dependency like the database, a brief database problem fails every server's check at once and the load balancer removes the whole fleet.

</details>

<details>
<summary><strong>05 · What is wrong with sticky sessions, and what is the alternative?</strong></summary>

**Answer:** They unbalance load and losing a server loses its users' sessions. Store session state in a shared store such as Redis, or in a signed token, so any server can serve any request.

</details>

<details>
<summary><strong>06 · The interviewer asks: "isn't the load balancer a single point of failure?" Answer.</strong></summary>

**Answer:** Run at least two across zones, active-active behind DNS, anycast or ECMP, or active-passive sharing a virtual IP that moves on failure. Managed cloud load balancers already do this.

</details>

<details>
<summary><strong>07 · What are the limits of DNS round robin as a load balancer?</strong></summary>

**Answer:** Resolvers cache one answer so load is uneven, it does not notice dead servers until the TTL expires, responses are small, and clients may pick any address.

</details>

<details>
<summary><strong>08 · Distinguish a forward proxy from a reverse proxy.</strong></summary>

**Answer:** A forward proxy acts for clients and hides them from servers (corporate proxy). A reverse proxy acts for servers and hides them from clients (NGINX, CDN edge, load balancer).

</details>

<details>
<summary><strong>09 · Your backend logs show every request coming from one IP after you added a proxy. Why, and what do you do?</strong></summary>

**Answer:** The backend sees the proxy's address. Have the proxy add X-Forwarded-For with the real client IP, and trust that header only when it comes from your own proxy.

</details>

<details>
<summary><strong>10 · How does an API gateway differ from a load balancer?</strong></summary>

**Answer:** A load balancer picks an instance of one service. A gateway picks which service handles a request and checks whether the caller is allowed, applying auth, quotas and aggregation.

</details>

<details>
<summary><strong>11 · What is the thick gateway anti-pattern, and what does Building Microservices recommend instead?</strong></summary>

**Answer:** Business logic piles up in a shared gateway owned by a separate team, so every change needs that team. Use a backend for frontend per UI, owned by the UI team, and keep business logic in the services.

</details>

<details>
<summary><strong>12 · One downstream service hangs and the whole gateway becomes slow. Why, and how do you prevent it?</strong></summary>

**Answer:** Gateway threads all block waiting on the hung service until the pool is exhausted. Use timeouts, circuit breakers and separate connection pools (bulkheads) per downstream service.

</details>

<details>
<summary><strong>13 · What is direct server return, and when does it help?</strong></summary>

**Answer:** The load balancer forwards inbound traffic but the server replies straight to the client using the balancer's address. It helps when responses are much larger than requests, such as video.

</details>

---

**Sources:** your Networking Essentials (section 3), Load Balancers and Design Trade-offs (Proxy vs Reverse Proxy, API Gateway) notes; Building Microservices, ch. 4, 9 and 11; System Design Interview vol 1, ch. 1 and 11; van Steen, Distributed Systems, ch. 3 and 6.
