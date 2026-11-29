---
title: "Networking Basics: IP, DNS, TCP and UDP"
description: The network layers that matter, IP addressing, how DNS resolves and scales, what one HTTPS request costs, and when to choose TCP, UDP or QUIC.
sidebar:
  order: 1
---

:::note[Key points]
- Three layers matter: **L3 network** (IP: addressing and routing), **L4 transport** (TCP, UDP, QUIC: process-to-process delivery), **L7 application** (HTTP, DNS, gRPC, WebSocket).
- Only the edge gets public IP addresses (load balancer, CDN, gateway). Everything else sits in private subnets.
- **DNS** maps names to addresses. It is hierarchical (root, TLD, authoritative), replicated and heavily cached. **TTL** decides how fast changes take effect.
- **TCP:** reliable, ordered, congestion-controlled, with handshake cost and head-of-line blocking. Default choice.
- **UDP:** no guarantees, tiny header. Use when a late packet is worthless (calls, games, live media, DNS).
- A new HTTPS connection costs 2 to 3 round trips before the first request byte, so reuse connections.
:::

## 1. Assumptions that do not hold

> Most of system design is a response to one of these eight false assumptions (Peter Deutsch's fallacies of distributed computing).

| False assumption | Reality | Design response |
| --- | --- | --- |
| The network is reliable | Packets drop, connections break | Timeouts, retries, idempotent operations |
| The network is secure | Anyone on the path may read or alter traffic | TLS everywhere, authenticated callers |
| The network is homogeneous | Different hardware, OSes, protocol versions | Standard protocols, neutral formats |
| Topology does not change | Servers come and go, routes shift | Names not addresses, service discovery, health checks |
| Latency is zero | Every hop costs time; distance sets a floor | Fewer round trips, caching, data locality |
| Bandwidth is infinite | Links fill, mobile especially | Compression, pagination, CDNs |
| Transport cost is zero | Serialisation costs CPU; transfer costs money | Compact formats, batching |
| There is one administrator | Many teams and organisations | Explicit contracts, versioned APIs, least privilege |

## 2. The layers worth knowing

*Diagram: a stack of layers. Data goes down the stack on the sender (each layer adds a header) and up the stack on the receiver (each layer strips one): application, transport, network.*

| Layer | Protocols | Provides | Where it shows up |
| --- | --- | --- | --- |
| L3 Network | IP | Addressing and best-effort routing of packets | Public vs private addresses, regions |
| L4 Transport | TCP, UDP, QUIC | Delivery between processes (ports); optionally reliability and ordering | TCP vs UDP, L4 load balancers, persistent connections |
| L7 Application | HTTP, DNS, WebSocket, gRPC | Meaning of messages: requests, responses, streams | API design, L7 load balancers, real-time features |

- Each layer adds a header on the way down and strips it on the way up.
- The higher a component works in the stack, the more it must parse and the more each request costs. <mark>That is the whole L4 vs L7 load balancer trade-off.</mark>
- IP routes each packet independently, so packets can arrive out of order. Reordering is the transport layer's job.
- Services are **connection-oriented** (set up, use, tear down, like a phone call) or **connectionless** (just send, like a letter).
- Name lookup, RPC, message queues and locking sit between transport and application. The textbook name is **middleware**; gRPC and Kafka are both middleware in this sense.

## 3. IP addressing

- **IPv4:** 32 bits, about 4.3 billion addresses, effectively exhausted. **IPv6:** 128 bits.
- **Public addresses** are globally routable. **Private addresses** (10.x, 172.16 to 172.31.x, 192.168.x) only mean something inside their network and reach the internet through **NAT** (network address translation), which rewrites private addresses to a public one at the router.
- An IP address finds the machine; a **port** finds the process (443 HTTPS, 5432 Postgres, 6379 Redis).
- Private does not mean secure: internal services still need firewall rules, authentication and usually encryption.

*Diagram: users on the internet reach a CDN and a load balancer, which are the only components with public addresses. Behind the load balancer, in a private network, sit two app servers, a cache and a database. Both app servers talk to the cache and the database.*

## 4. DNS

> DNS is the internet's phone book: it turns a name into an address and returns no content.

:::note[The hierarchy]
- **Resolver** (your ISP's or a public one such as 8.8.8.8): does the lookup on the client's behalf and caches results.
- **Root servers:** point to the right TLD servers. There are 13 logical root names, each served by many machines worldwide on the same address (anycast).
- **TLD servers** (.com, .io, .uk): point to the domain's authoritative servers.
- **Authoritative servers:** hold the actual records for the domain.
:::

<iframe class="viz" src="/notes/viz/networking-basics/dns-resolution-steps.html" title="DNS resolution step by step" loading="lazy"></iframe>

*Interactive: a cold lookup of example.com. The client asks its resolver (recursive); the resolver asks a root server for the .com servers, a .com server for example.com's authoritative servers, then an authoritative server for the address and a TTL. The next lookup is a cache hit. A slider shows how the TTL limits how fast a changed record takes effect.*

**Iterative vs recursive**

- **Iterative:** each server answers with a referral, and the asker makes the next request itself.
- **Recursive:** the server finishes the lookup for you and returns the final answer.
- In practice both: the client makes one recursive request to its resolver, and the resolver walks the hierarchy iteratively. Root and TLD servers only answer iteratively, because doing whole lookups for the internet would overwhelm them.

**Records**

| Record | Maps | Typical use |
| --- | --- | --- |
| A / AAAA | Name to IPv4 / IPv6 | Point a domain at a load balancer |
| CNAME | Name to another name | Point a subdomain at a CDN |
| NS | Zone to its authoritative servers | Delegate to a DNS provider |
| MX | Domain to mail servers | Email routing |
| TXT | Free text | Ownership verification, email policy |

Also: SOA (zone admin details), SRV (host for a named service), PTR (address back to name).

**Caching and TTL:** browser, OS and resolver all cache records until their TTL expires.

| TTL | Benefit | Cost | Use when |
| --- | --- | --- | --- |
| Low (60 to 300 s) | Changes and failovers take effect in minutes | More queries, more dependence on DNS | Failover records, before a migration |
| High (hours) | Fewer lookups, faster first connection | Stale answers linger | Stable endpoints |

A DNS change can never take effect faster than the TTL already handed out, and some clients cache longer than they should. DNS is eventually consistent and a slow steering wheel.

**What DNS does in a design**

- Coarse load balancing: return several addresses in rotating order.
- Geographic or latency-based routing to the nearest region.
- Failover: health-checked records stop returning dead endpoints.
- Removing the load balancer as a single point of failure by publishing several LB addresses.
- Queries use UDP port 53, falling back to TCP for large responses.

**How DNS scales**

- **Partitioning:** the name space is split into zones, delegated by NS records.
- **Replication:** several servers per zone, kept in sync by zone transfer.
- **Caching:** at every level, driven by what each resolver's users ask.

:::caution[Catch]
Authoritative servers see the **resolver's** address, not the user's. Geo-routing can send users of a distant public resolver to the wrong region.
:::

**Security**

| Mechanism | What it does | Gives you |
| --- | --- | --- |
| DNSSEC | Signs records in a chain of trust up to the root | **Integrity**, not privacy |
| DNS over TLS / HTTPS | Encrypts the client-to-resolver hop | **Privacy** |

## 5. What one web request costs

<iframe class="viz" src="/notes/viz/networking-basics/https-request-steps.html" title="What one HTTPS request costs" loading="lazy"></iframe>

*Interactive: a message sequence for a new HTTPS connection. TCP handshake (1 round trip), TLS handshake (1 round trip with TLS 1.3, 2 with TLS 1.2), then the request and response. You can change the round-trip time, switch TLS version and turn on connection reuse.*

1. DNS lookup (often cached).
2. TCP handshake: SYN, SYN-ACK, ACK. One round trip.
3. TLS handshake: one more round trip with TLS 1.3, two with TLS 1.2.
4. HTTP request.
5. Server work: application logic, cache and database calls.
6. HTTP response, usually many packets.
7. Teardown, or more commonly keep the connection open for reuse.

:::tip[The number to remember]
At 80 ms per round trip, 2 to 3 round trips of setup is **160 to 240 ms before the request is even sent**. That is why keep-alive, connection pools and HTTP/2 multiplexing matter.
:::

- A connection is state held on both ends: cheap for short requests, expensive for millions of long-lived ones.

## 6. TCP

*Diagram: the TCP three-way handshake. The client sends SYN, the server replies SYN-ACK, the client sends ACK, and data can flow.*

Connection-oriented, reliable and ordered.

- Three-way handshake sets up the connection.
- Every byte is sequenced and acknowledged; unacknowledged data is resent.
- Ordering holds within one connection, not across connections.
- **Flow control** protects a slow receiver; **congestion control** backs off when the network is saturated.
- Costs: a round trip of setup, a 20 to 60 byte header, per-connection memory, and **head-of-line blocking** (one lost packet stalls everything behind it).
- TCP hides lost packets, but not a broken connection. The application gets an error and must decide what to resend, so retries and idempotency are still application concerns.

**Sockets**

- A server calls `socket` → `bind` → `listen` → `accept`.
- `accept` returns a **new** socket per client while the original keeps listening.
- Each connection is identified by **client address + port and server address + port**, which is how one port serves many clients.
- <mark>When accept cannot keep up, the listen queue fills and new connections fail: often the first visible sign of overload.</mark>

## 7. UDP (User Datagram Protocol)

Connectionless and minimal: ports and a checksum on top of IP, nothing else.

- No handshake, acknowledgement, ordering or duplicate protection; 8 byte header.
- Fits cases where a late packet is worthless: voice and video calls, game state, DNS, lossy telemetry.
- Browsers cannot open raw UDP sockets; they reach UDP only through WebRTC or QUIC. A UDP design needs a fallback for web clients.

## 8. QUIC

A transport built on UDP that underlies HTTP/3.

- Reliability and ordering per stream, so a lost packet only stalls its own stream.
- TLS 1.3 built in; one round trip to set up, zero when resuming.
- Connections survive switching networks (Wi-Fi to mobile).
- Worth one sentence in a performance discussion, not a design centrepiece.

## 9. TCP vs UDP

<iframe class="viz" src="/notes/viz/networking-basics/tcp-vs-udp-steps.html" title="TCP versus UDP when a packet is lost" loading="lazy"></iframe>

*Interactive: three packets are sent and the second is lost. With TCP it is resent after a timeout and segment 3 waits behind it (head-of-line blocking), so 2 and 3 arrive late but in order. With UDP it is skipped and segment 3 is delivered at once. A last step lets you pick the protocol and which packet to lose.*

| Property | TCP | UDP |
| --- | --- | --- |
| Connection | Handshake first | None |
| Delivery | Guaranteed, retransmitted | Best effort |
| Ordering | Preserved | Not preserved |
| Flow and congestion control | Yes | No |
| Header | 20 to 60 bytes | 8 bytes |
| Weak point | Setup latency, head-of-line blocking | Loss and reordering are your problem |
| Typical use | APIs, web, databases, payments, chat messages | Calls, live media, games, DNS |

:::tip[Rule of thumb]
Default to TCP. Ask one question: *if a packet is lost, is it still worth waiting for?* If the next update replaces it anyway, and the clients are not browsers (or have a fallback), UDP wins.
:::

*Decision flow: must every byte arrive, in order? Yes: TCP. No: is a late packet still useful? Yes: TCP. No: are the clients browsers? No: UDP. Yes: WebRTC for media, otherwise HTTP.*

**Real products mix both**

- Messaging app: text and uploads over TCP, calls over UDP.
- Video on demand: HTTP over TCP, because the buffer absorbs delay.
- Live call: UDP, because it cannot buffer.

## 10. Where it shows up in interviews

- Usually implicit: assume TCP and HTTPS unless there is a reason not to.
- Real-time media, gaming or location pings: justify UDP or WebRTC.
- Multi-region and failover: DNS routing, bounded by TTL.

:::tip[Say it in the interview]
- "DNS failover is bounded by TTL, so I would not rely on it alone for fast recovery."
- "I will assume TCP everywhere except the media path, where a late packet is useless."
:::

:::danger[Common mistakes]
- Saying UDP is faster, so it is better.
- Treating a DNS change as instant.
- Giving a database a public address.
- Forgetting each arrow on the diagram is a connection with setup cost.
:::

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · What does each of L3, L4 and L7 provide, and name a protocol at each.</strong></summary>

**Answer:** L3 network: addressing and routing (IP). L4 transport: process-to-process delivery, optionally reliable and ordered (TCP, UDP). L7 application: the meaning of messages (HTTP, DNS, gRPC).

</details>

<details>
<summary><strong>02 · Which components in a typical design should have public IP addresses?</strong></summary>

**Answer:** Only the edge: load balancers, the CDN and the API gateway. App servers, caches and databases sit in private subnets.

</details>

<details>
<summary><strong>03 · Walk through resolving example.com from a cold cache.</strong></summary>

**Answer:** The client asks its resolver (recursive). The resolver asks a root server for the .com servers, asks a .com server for example.com's authoritative servers, then asks an authoritative server for the address. It returns the address with a TTL and caches it.

</details>

<details>
<summary><strong>04 · Why do root and TLD servers only answer iteratively?</strong></summary>

**Answer:** Carrying full lookups for the whole internet would overwhelm them. Answering with a referral keeps their work per query small; resolvers do the walking and caching.

</details>

<details>
<summary><strong>05 · You plan to fail over a region by changing DNS. What limits how fast it works, and what would you do beforehand?</strong></summary>

**Answer:** The TTL already handed out, plus clients that cache longer than they should. Lower the TTL well before you need it and do not rely on DNS alone; combine it with health-checked load balancers or anycast.

</details>

<details>
<summary><strong>06 · How many round trips does a brand-new HTTPS request need before the request is sent, and why does that matter?</strong></summary>

**Answer:** One for TCP plus one (TLS 1.3) or two (TLS 1.2) for TLS. At 80 ms per round trip that is 160 to 240 ms of setup, which is why connection reuse matters.

</details>

<details>
<summary><strong>07 · What is head-of-line blocking in TCP, and how does QUIC reduce it?</strong></summary>

**Answer:** One lost packet holds up all later data on the connection until it is resent. QUIC keeps ordering per stream, so a loss only stalls its own stream.

</details>

<details>
<summary><strong>08 · TCP is reliable. Why do applications still need retries and idempotency?</strong></summary>

**Answer:** TCP hides lost packets but not a broken connection. If the connection drops mid-request, the client cannot know whether the server acted, so it must retry and the server must handle duplicates safely.

</details>

<details>
<summary><strong>09 · When would you choose UDP, and what is the catch for web clients?</strong></summary>

**Answer:** When a late packet is useless and the next one replaces it: calls, live video, games. Browsers cannot open raw UDP sockets, so web clients need WebRTC or a fallback.

</details>

<details>
<summary><strong>10 · How does one server port handle thousands of clients?</strong></summary>

**Answer:** accept returns a new socket for each client while the listening socket keeps listening. Each connection is identified by both addresses and both ports.

</details>

<details>
<summary><strong>11 · Name the three techniques that make DNS scale.</strong></summary>

**Answer:** Partitioning the name space into delegated zones, replicating each zone across several servers, and caching at every level.

</details>

---

**Sources:** your Networking Essentials (section 1) and Domain Name System notes; van Steen, Distributed Systems, ch. 4 and 6; System Design Interview vol 1, ch. 1.
