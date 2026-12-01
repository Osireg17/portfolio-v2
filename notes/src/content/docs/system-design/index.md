---
title: System Design
description: Start here. Every System Design note, grouped by topic, with a suggested reading order.
---

Personal revision notes for system design interviews. Each page has a diagram or step-through where one helps, recall questions at the end, and links to the pages it builds on. Press `/` to search.

:::tip[Where to start]
New to the topic: read sections 1 to 8 in order. Revising before an interview: skim the [Design Trade-offs Cheat Sheet](/notes/system-design/trade-offs/design-trade-offs-cheat-sheet/) first, then jump into whichever row you are shaky on.
:::

## 1. Foundations

Requirements, estimation, scaling vocabulary, consistency and CAP.

| # | Page |
|---|------|
| 1 | [Requirements and Estimation](/notes/system-design/foundations/requirements-and-estimation/) |
| 2 | [Scalability, Availability and Reliability](/notes/system-design/foundations/scalability-availability-reliability/) |
| 3 | [Consistency, Failure Models and CAP](/notes/system-design/foundations/consistency-failure-models-cap/) |
| 4 | [Architectural Styles: Monoliths, Layers, Tiers and Serverless](/notes/system-design/foundations/architectural-styles/) |

## 2. Networking and APIs

From packets to API design, load balancing, CDNs and rate limits.

| # | Page |
|---|------|
| 1 | [Networking Basics: IP, DNS, TCP and UDP](/notes/system-design/networking-and-apis/networking-basics/) |
| 2 | [HTTP, REST, gRPC and GraphQL](/notes/system-design/networking-and-apis/http-rest-grpc-graphql/) |
| 3 | [API Design](/notes/system-design/networking-and-apis/api-design/) |
| 4 | [Real-Time Communication: Polling, SSE, WebSockets and Webhooks](/notes/system-design/networking-and-apis/real-time-communication/) |
| 5 | [Load Balancers, Reverse Proxies and API Gateways](/notes/system-design/networking-and-apis/load-balancers-proxies-gateways/) |
| 6 | [Content Delivery Networks](/notes/system-design/networking-and-apis/content-delivery-networks/) |
| 7 | [Rate Limiting](/notes/system-design/networking-and-apis/rate-limiting/) |

## 3. Microservices

Splitting a system up, and the patterns that keep it coherent.

| # | Page |
|---|------|
| 1 | [Decomposition and Strangler Fig](/notes/system-design/microservices/decomposition-and-strangler-fig/) |
| 2 | [Service Discovery and Config Externalisation](/notes/system-design/microservices/service-discovery-and-config/) |
| 3 | [Sidecar and Service Mesh](/notes/system-design/microservices/sidecar-and-service-mesh/) |
| 4 | [Database per Service](/notes/system-design/microservices/database-per-service/) |
| 5 | [Sagas](/notes/system-design/microservices/sagas/) |
| 6 | [Event-Driven Architecture and Pub/Sub](/notes/system-design/microservices/event-driven-architecture-and-pub-sub/) |
| 7 | [CQRS and Event Sourcing](/notes/system-design/microservices/cqrs-and-event-sourcing/) |

## 4. Data and storage

Databases, replication, partitioning, caching, search, IDs and counters.

| # | Page |
|---|------|
| 1 | [Data Models and Choosing a Database](/notes/system-design/data-and-storage/data-models-and-choosing-a-database/) |
| 2 | [Storage Engines, Indexes and Durability](/notes/system-design/data-and-storage/storage-engines-indexes-durability/) |
| 3 | [Transactions, Isolation and Concurrency Control](/notes/system-design/data-and-storage/transactions-isolation-concurrency/) |
| 4 | [Leader-Based Replication](/notes/system-design/data-and-storage/leader-based-replication/) |
| 5 | [Leaderless Replication and Quorums](/notes/system-design/data-and-storage/leaderless-replication-and-quorums/) |
| 6 | [Partitioning and Consistent Hashing](/notes/system-design/data-and-storage/partitioning-and-consistent-hashing/) |
| 7 | [Consensus, Coordination and Distributed Transactions](/notes/system-design/data-and-storage/consensus-coordination-and-distributed-transactions/) |
| 8 | [Caching and Distributed Caches](/notes/system-design/data-and-storage/caching-and-distributed-caches/) |
| 9 | [Blob Storage and File Uploads](/notes/system-design/data-and-storage/blob-storage-and-file-uploads/) |
| 10 | [Search and Inverted Indexes](/notes/system-design/data-and-storage/search-and-inverted-indexes/) |
| 11 | [IDs, Clocks and Ordering](/notes/system-design/data-and-storage/ids-clocks-and-ordering/) |
| 12 | [Counters, Hot Keys and Top K](/notes/system-design/data-and-storage/counters-hot-keys-and-top-k/) |

## 5. Messaging and async

Queues, delivery guarantees, stream processing, fan-out and jobs.

| # | Page |
|---|------|
| 1 | [Message Queues, Pub/Sub and Event Logs](/notes/system-design/messaging/message-queues-pubsub-and-event-logs/) |
| 2 | [Delivery Guarantees, Idempotency and the Outbox](/notes/system-design/messaging/delivery-guarantees-idempotency-and-the-outbox/) |
| 3 | [Batch and Stream Processing](/notes/system-design/messaging/batch-and-stream-processing/) |
| 4 | [Fan-out: Push vs Pull](/notes/system-design/messaging/fan-out-push-vs-pull/) |
| 5 | [Job Scheduling and Background Work](/notes/system-design/messaging/job-scheduling-and-background-work/) |

## 6. Reliability and resilience

Timeouts, retries, breakers, multi-region and failure modes.

| # | Page |
|---|------|
| 1 | [Timeouts, Retries, Circuit Breakers and Bulkheads](/notes/system-design/reliability/timeouts-retries-circuit-breakers-and-bulkheads/) |
| 2 | [Latency, Geography and Multi-Region Design](/notes/system-design/reliability/latency-geography-and-multi-region-design/) |
| 3 | [Failure Modes and Resilience](/notes/system-design/reliability/failure-modes-and-resilience/) |

## 7. Operating in production

Observability, deployments and zero-downtime migrations.

| # | Page |
|---|------|
| 1 | [Logging, Monitoring and Tracing](/notes/system-design/operations/logging-monitoring-and-tracing/) |
| 2 | [Deployments and Zero-Downtime Migrations](/notes/system-design/operations/deployments-and-zero-downtime-migrations/) |

## 8. Design trade-offs

The one-page cheat sheet of defaults and when to switch.

| # | Page |
|---|------|
| 1 | [Design Trade-offs Cheat Sheet](/notes/system-design/trade-offs/design-trade-offs-cheat-sheet/) |
