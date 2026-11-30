---
title: Design Trade-offs Cheat Sheet
description: One line per common system design comparison with the default choice, when to switch, and a link to the full explanation; plus the shape of a good trade-off answer and scenario questions.
sidebar:
  order: 1
---

:::note[How to use this page]
One line per common comparison, with the default choice and when to switch. Each row links to the page with the full explanation. Read it the night before an interview, or test yourself with the questions at the bottom.
:::

## Networking and APIs

| Choice | Default | Switch when | Details |
| --- | --- | --- | --- |
| TCP vs UDP | TCP | A late packet is useless (calls, games, live video) | [Networking Basics](/notes/system-design/networking-and-apis/networking-basics/) |
| REST vs gRPC vs GraphQL | REST at the edge | gRPC for internal hot paths; GraphQL for many clients with different data needs | [HTTP, REST, gRPC and GraphQL](/notes/system-design/networking-and-apis/http-rest-grpc-graphql/) |
| Polling vs long polling vs SSE vs WebSocket vs webhook | Plain request-response | SSE for one-way push; WebSocket for frequent two-way; webhook for server-to-server | [Real-Time Communication](/notes/system-design/networking-and-apis/real-time-communication/) |
| L4 vs L7 load balancer | L7 round robin | L4 least connections for WebSockets and non-HTTP | [Load Balancers, Proxies and Gateways](/notes/system-design/networking-and-apis/load-balancers-proxies-gateways/) |
| Forward vs reverse proxy | Reverse proxy in front of servers | Forward proxy for outbound control of clients | [Load Balancers, Proxies and Gateways](/notes/system-design/networking-and-apis/load-balancers-proxies-gateways/) |
| API gateway vs direct exposure | Gateway at the public edge | Direct calls or a mesh between internal services; BFF per client type | [Load Balancers, Proxies and Gateways](/notes/system-design/networking-and-apis/load-balancers-proxies-gateways/) |
| CDN vs direct serving | CDN for static and media | Direct for personalised data, internal tools, rarely requested files | [Content Delivery Networks](/notes/system-design/networking-and-apis/content-delivery-networks/) |
| Token bucket vs other rate limiters | Token bucket | Leaky bucket for smooth output; sliding window for exact rolling limits | [Rate Limiting](/notes/system-design/networking-and-apis/rate-limiting/) |

## Data

| Choice | Default | Switch when | Details |
| --- | --- | --- | --- |
| SQL vs NoSQL | Relational (Postgres) | Very high write volume by key, simple key access at huge scale, documents, graphs | [Data Models and Choosing a Database](/notes/system-design/data-and-storage/data-models-and-choosing-a-database/) |
| Normalise vs denormalise | Normalised source of truth | Denormalise read paths when reads dominate and staleness is fine | [Data Models and Choosing a Database](/notes/system-design/data-and-storage/data-models-and-choosing-a-database/) |
| B-tree vs LSM tree | B-tree (read-heavy OLTP) | LSM for write-heavy ingestion | [Storage Engines, Indexes and Durability](/notes/system-design/data-and-storage/storage-engines-indexes-durability/) |
| Read-heavy vs write-heavy fixes | Cache, replicas, indexes, precompute | Writes: LSM, sharding, batching, fewer indexes | [Storage Engines, Indexes and Durability](/notes/system-design/data-and-storage/storage-engines-indexes-durability/) |
| ACID vs BASE | Transactions for invariants | Relax for availability where staleness is acceptable; sagas across services | [Transactions, Isolation and Concurrency](/notes/system-design/data-and-storage/transactions-isolation-concurrency/) |
| Optimistic vs pessimistic locking | Atomic updates or OCC version check | Row locks under high contention | [Transactions, Isolation and Concurrency](/notes/system-design/data-and-storage/transactions-isolation-concurrency/) |
| Sync vs async replication | Async with one sync follower | Fully sync where no write may be lost | [Leader-Based Replication](/notes/system-design/data-and-storage/leader-based-replication/) |
| Single leader vs multi-leader vs leaderless | Single leader | Multi-leader for multi-region writes or offline clients; leaderless for write availability | [Leader-Based Replication](/notes/system-design/data-and-storage/leader-based-replication/) · [Leaderless Replication and Quorums](/notes/system-design/data-and-storage/leaderless-replication-and-quorums/) |
| Range vs hash partitioning | Hash | Range when range scans matter and keys spread evenly | [Partitioning and Consistent Hashing](/notes/system-design/data-and-storage/partitioning-and-consistent-hashing/) |
| CP vs AP | Decide per feature | CP for money, inventory, uniqueness; AP for feeds, likes, presence | [Consistency, Failure Models and CAP](/notes/system-design/foundations/consistency-failure-models-cap/) |
| 2PC vs saga | Avoid cross-shard transactions with a good shard key | 2PC within one database system; sagas across services | [Consensus, Coordination and Distributed Transactions](/notes/system-design/data-and-storage/consensus-coordination-and-distributed-transactions/) |
| Cache-aside vs read-through; write-through vs write-back vs write-around | Cache-aside, delete on write | Write-through for read-your-writes; write-back for loss-tolerant counters; write-around for write-once data | [Caching and Distributed Caches](/notes/system-design/data-and-storage/caching-and-distributed-caches/) |
| Client vs proxy vs server cache | All three for public sites | Server-side only for per-user data | [Caching and Distributed Caches](/notes/system-design/data-and-storage/caching-and-distributed-caches/) |
| Redis vs Memcached | Redis | Memcached for simple multithreaded string caching | [Caching and Distributed Caches](/notes/system-design/data-and-storage/caching-and-distributed-caches/) |
| UUID vs Snowflake vs range handler | Snowflake | UUID when size and order do not matter; range handler for compact unordered IDs | [IDs, Clocks and Ordering](/notes/system-design/data-and-storage/ids-clocks-and-ordering/) |
| Replication vs erasure coding | 3x replication for hot data | Erasure coding for cold data | [Blob Storage and File Uploads](/notes/system-design/data-and-storage/blob-storage-and-file-uploads/) |

## Messaging and processing

| Choice | Default | Switch when | Details |
| --- | --- | --- | --- |
| Kafka vs RabbitMQ/SQS | SQS/RabbitMQ for task queues | Kafka for high-volume streams, replay, many consumer groups | [Message Queues, Pub/Sub and Event Logs](/notes/system-design/messaging/message-queues-pubsub-and-event-logs/) |
| At-most-once vs at-least-once | At-least-once + idempotent consumers | At-most-once only for loss-tolerant data | [Delivery Guarantees, Idempotency and the Outbox](/notes/system-design/messaging/delivery-guarantees-idempotency-and-the-outbox/) |
| Dual write vs outbox vs CDC | Outbox | CDC for replicating tables to caches, search and analytics | [Delivery Guarantees, Idempotency and the Outbox](/notes/system-design/messaging/delivery-guarantees-idempotency-and-the-outbox/) |
| Batch vs stream | Batch | Stream when value decays fast (fraud, alerts, live views) | [Batch and Stream Processing](/notes/system-design/messaging/batch-and-stream-processing/) |
| Fan-out on write vs on read | Push for most users | Pull for celebrities; hybrid | [Fan-out: Push vs Pull](/notes/system-design/messaging/fan-out-push-vs-pull/) |
| Choreography vs orchestration | Choreography for simple reactions | Orchestration for long multi-step processes | [Event-Driven Architecture and Pub/Sub](/notes/system-design/microservices/event-driven-architecture-and-pub-sub/) |
| Sync call vs event | Event for side effects | Sync when the caller needs the answer now | [Event-Driven Architecture and Pub/Sub](/notes/system-design/microservices/event-driven-architecture-and-pub-sub/) |

## Architecture and operations

| Choice | Default | Switch when | Details |
| --- | --- | --- | --- |
| Monolith vs microservices | Modular monolith first | Team coordination, independent scaling or release cadence become the bottleneck | [Architectural Styles](/notes/system-design/foundations/architectural-styles/) |
| Serverless vs servers | Containers for core services | Serverless for spiky, event-driven side tasks | [Architectural Styles](/notes/system-design/foundations/architectural-styles/) |
| Scale up vs scale out | Scale out stateless tiers | Scale up the database first, then replicas, then shards | [Scalability, Availability and Reliability](/notes/system-design/foundations/scalability-availability-reliability/) |
| Active-active vs active-passive | Active-passive for simplicity | Active-active for global latency and availability | [Latency, Geography and Multi-Region Design](/notes/system-design/reliability/latency-geography-and-multi-region-design/) |
| Fail open vs fail closed | Open for ordinary reads | Closed for security and money | [Rate Limiting](/notes/system-design/networking-and-apis/rate-limiting/) |
| Pull vs push metrics | Pull | Push for short-lived jobs and firewalled hosts | [Logging, Monitoring and Tracing](/notes/system-design/operations/logging-monitoring-and-tracing/) |
| Retry vs fail fast | Retry transient errors with backoff and jitter | Circuit breaker opens when a dependency is clearly failing | [Timeouts, Retries, Circuit Breakers and Bulkheads](/notes/system-design/reliability/timeouts-retries-circuit-breakers-and-bulkheads/) |

## The shape of a good trade-off answer

:::note[Default → cost → switch → detect]
1. State the default and why it fits the requirements.
2. Name what it costs.
3. Say what would make you switch, with a number or a requirement.
4. Mention how you would detect that the switch is needed (metric or symptom).
:::

<iframe class="viz" src="/notes/viz/design-trade-offs-cheat-sheet/answer-shape-steps.html" title="Building a trade-off answer: default, cost, switch, detect" loading="lazy"></iframe>

:::tip[Say it in the interview]
"Cache-aside in Redis with a 60 s TTL, because reads outnumber writes 100 to 1 and the feed can be a minute stale. The cost is staleness and a cold-start miss rate. If we needed users to see their own edits instantly I would delete the key on write, and I would watch hit rate and database QPS to know if the TTL is wrong."
:::

## Recall questions

Try answering before expanding each question. Each answer is short; the linked pages have the detail.

<details><summary><strong>01 · Your chat app needs real-time delivery. Which transport, which load balancer, which algorithm?</strong></summary>

**Answer:** WebSockets, an L4 load balancer, least connections, plus a connection registry or pub/sub to route messages to the right server.

</details>

<details><summary><strong>02 · Payments ledger: database, isolation approach, and messaging pattern?</strong></summary>

**Answer:** Relational database with transactions and unique constraints, idempotency keys on every write, and an outbox to publish events reliably.

</details>

<details><summary><strong>03 · Likes on viral posts: storage and counting approach?</strong></summary>

**Answer:** Record likes idempotently (unique user-post pairs); count with sharded counters or stream aggregation; serve a cached total that may lag a few seconds.

</details>

<details><summary><strong>04 · News feed for 500M users: push or pull?</strong></summary>

**Answer:** Hybrid: fan out post IDs on write for normal accounts, merge celebrity posts at read time, cache feeds only for active users.

</details>

<details><summary><strong>05 · Analytics queries slow the main database. What changes?</strong></summary>

**Answer:** Stream changes via CDC into a column-oriented warehouse and run analytics there; batch or stream jobs build reports.

</details>

<details><summary><strong>06 · You must update an order and notify three services reliably. How?</strong></summary>

**Answer:** Write the order and an outbox event in one transaction; a relay publishes to Kafka; consumers process idempotently; failures go to a DLQ.

</details>

<details><summary><strong>07 · A global product with users on every continent. Three latency moves?</strong></summary>

**Answer:** CDN for static and media, regional deployments with geo-DNS, and data located in the user's home region.

</details>

<details><summary><strong>08 · When would you choose an AP store over a CP store?</strong></summary>

**Answer:** When staying available matters more than every read being current: feeds, likes, presence, carts. Choose CP for money, stock and uniqueness.

</details>

---

**Sources:** your Design Trade-offs notes and every page linked above.

Previous: [Deployments and Zero-Downtime Migrations](/notes/system-design/operations/deployments-and-zero-downtime-migrations/) · You have reached the last page.
