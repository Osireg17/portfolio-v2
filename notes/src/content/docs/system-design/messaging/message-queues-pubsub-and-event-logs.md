---
title: Message Queues, Pub/Sub and Event Logs
description: How message brokers decouple services, the work queue, pub/sub and partitioned log models, ordering, consumer groups, durability, backlogs, and how to design a distributed queue and a pub/sub system.
sidebar:
  order: 1
---

:::note[Key points]
- A message broker lets producers hand off work without waiting for consumers: **decouple, buffer, scale, recover**.
- Three models: **work queue** (each message to one worker; RabbitMQ, SQS), **pub/sub** (each subscription gets a copy), **partitioned log** (records retained; each consumer group tracks an offset and can replay; Kafka).
- **Ordering** is only per queue or per partition. Use a partition key (e.g. order_id) for per-entity order; avoid global order.
- **Durability** depends on replication and the producer acknowledgement setting (leader-only vs all in-sync replicas).
- A queue smooths spikes; it does not fix permanent under-capacity. Watch consumer lag and the age of the oldest message.
- Choose **Kafka** for high-volume streams and replay, **RabbitMQ/SQS** for task queues with per-message acks and routing.
:::

## 1. Why a message queue?

- **Decouple:** producers do not need consumers to be up.
- **Buffer:** absorb spikes when workers are slower than arrivals (load levelling).
- **Scale:** add consumers, partitions or brokers independently.
- **Recover:** durable messages are retried after crashes.

> **Example:** the API records an order and publishes OrderPlaced; an email worker sends the confirmation later, so the response does not wait on the email provider.

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/queue-basic-diagram.html" title="Application A hands messages to a queue and Application B receives them" loading="lazy"></iframe>

Use cases: sending emails, image/video processing, order fulfilment, event fan-out between microservices, activity tracking, log and metrics pipelines, request buffering.

**Synchronous vs asynchronous communication**

- A REST call waits for completion (transient, synchronous).
- Publishing to a queue waits only for the broker to accept it (persistent, asynchronous).
- Sender and receiver need not be running at the same time.

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/queue-fifo-diagram.html" title="A queue: producers add at the back, consumers take from the front" loading="lazy"></iframe>

## 2. Queue vs pub/sub vs log

| Model | Who receives a message | Purpose | Trade-off |
| --- | --- | --- | --- |
| Work queue | One worker from a competing group | Background jobs | Acks, retries, visibility timeouts |
| Pub/sub | Every subscription | Fan-out notifications, integration events | More downstream work; subscribers fail independently |
| Partitioned log | Each consumer group independently, by offset; can replay | Event streams, analytics, event-driven pipelines | Retention and offset management |

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/queue-models-steps.html" title="Work queue, pub/sub and log, step by step" loading="lazy"></iframe>

:::note[DDIA's distinction]
- **AMQP/JMS-style broker:** messages are deleted once acknowledged, and redelivery can reorder them.
- **Log-based broker (Kafka):** messages are appended to partitions and kept; consumers just move an offset, so replay is cheap and reading does not change the log.
:::

## 3. Messaging patterns

- **Point-to-point (competing consumers):** one task, one worker per attempt. Thumbnail generation across 10 workers. Duplicates possible on retries.
- **Publish-subscribe:** one event, many independent subscribers. UserRegistered triggers email, analytics and recommendations without the producer knowing.
- **Request-reply:** request with a correlation_id and reply-to address; worker replies later. Handle timeouts and late or duplicate replies.
- **Fan-out/fan-in (scatter-gather):** split work, process in parallel, aggregate when all (or a quorum) reply.
- **Dead-letter queue:** messages that keep failing are moved aside with their error for inspection and replay.

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/request-reply-diagram.html" title="Request-reply over two queues with a correlation ID" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/fan-out-fan-in-diagram.html" title="Fan-out splits a task into subtasks, fan-in aggregates the results" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/dlq-retry-steps.html" title="Retries and a dead-letter queue, step by step" loading="lazy"></iframe>

> The patterns compose: a pub/sub event can feed a point-to-point email queue whose failures go to a DLQ.

## 4. Request lifecycle

```txt
Producer(s)
    |
    v
API / broker gateway --auth, validation, quota, routing--> Metadata service
    |
    v
Partition leader ----replication----> follower A / follower B
    |
    | durable append + producer acknowledgement policy
    v
Consumer group -> worker -> business DB / downstream service
    |
    v
ACK / commit offset / delete (depending on broker model)
```

- **Control plane:** queue config, partition placement, leader assignment, membership.
- **Data plane:** publishing, storing, replicating, reading and acking messages.

:::caution[Catch]
A broker ack to the producer means the broker accepted the message under its guarantees, **not** that any consumer processed it. Consumers ack only after the work is durably done.
:::

## 5. Ordering

**Why does ordering matter?** Some messages depend on earlier events. For example, `CreateUser` must complete before `SendWelcomeEmail`; otherwise a faster email worker may process the second message before the user exists. A queue can preserve **delivery order** without guaranteeing **processing order** when multiple consumers work concurrently.

- **Best effort:** no strict ordering guarantee. In a competing-consumer queue, messages may be handed to different workers; retries and redelivery can change the order in which work completes.
- **Per-entity ordering:** use a stable key (e.g. `order_id`) so related events share the same ordered stream. **Kafka** orders records within a partition; **SQS FIFO** uses a `MessageGroupId`. Other orders can be processed in parallel.
- **Global total ordering:** every message has a single shared sequence. This needs a shared ordering point or coordination and can limit throughput, so it is rarely necessary.

**Example: ordering by `order_id`**

```txt
Order 42: Created → Paid → Shipped ──> Partition A ──> Worker 1
Order 73: Created → Cancelled      ──> Partition B ──> Worker 2
```

Both orders can progress concurrently, while the events for **each order** remain in sequence. However, assigning records to a partition only preserves their **log order**: the consumer must avoid overlapping side effects for that key.

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/ordering-over-network-diagram.html" title="Messages sent as D, C, B, A can arrive as B, D, C, A" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/ordering-steps.html" title="Ordering with a partition key, step by step" loading="lazy"></iframe>

**What can break ordering?**

- **Parallel consumers:** worker B finishes message 2 before worker A finishes message 1.
- **Retries/crashes:** message 1 fails or is redelivered after message 2; the consumer might also repeat work it completed before crashing.
- **Multiple producers:** the broker orders records as they reach it, not necessarily in the order business events occurred.

:::caution[Design trade-off]
Preserve ordering **per entity**, not across the entire system. Process each key serially, make handlers idempotent and use entity versions or state checks where late/duplicate events would be harmful. A slow or failed message can block later work for that key; unrelated keys should still progress.
:::

:::tip[Say it in the interview]
"I'd use `order_id` as the partition or message-group key and process events for each order sequentially. That preserves per-order ordering without sacrificing parallelism across different orders. I'd also account for retries and duplicates."
:::

## 6. Partitions and consumer groups

- **Partitioning:** Hash `partition_key` to a partition. Same key goes to the same partition, preserving ordering per key (assuming stable partitioning).
- **Consumer groups:** Each partition is owned by one consumer within a group. Different groups consume independently, each tracking their own offsets.
- **Parallelism:** Capped by the number of partitions. Extra consumers sit idle. More partitions add coordination and rebalancing cost.
- **Failures:** On consumer failure, partitions are reassigned (rebalance); fence stale owners to prevent conflicting work.
- **Offsets:** Consumers commit offsets to track progress. Commit after processing for at-least-once delivery (duplicates possible → use idempotency).
- **Hot partitions:** A single hot key still bottlenecks on its partition. Sharding the key can help, but sacrifices per-key ordering.

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/consumer-group-steps.html" title="Partitions and consumer groups, step by step" loading="lazy"></iframe>

Inside a single queue there is a related question: how do threads share it safely? A mutex is simple but contends, a single-producer single-consumer ring buffer avoids the lock, and partitioning removes the shared queue altogether.

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/queue-concurrency-steps.html" title="Queue concurrency: lock, SPSC ring and partitions" loading="lazy"></iframe>

## 7. Persistence, replication and failover

- Each partition has a leader and followers. The leader sequences writes; followers copy the log; on leader failure an in-sync follower is promoted.

| Producer ack setting | Durability | Cost |
| --- | --- | --- |
| Leader-only (Kafka acks=1) | An acked message can be lost if the leader dies before replicating | Fast |
| All in-sync replicas (acks=all, min.insync.replicas) | Survives a node loss | More latency; writes stall if too few replicas are in sync |

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/replication-acks-steps.html" title="Producer acks and failover, step by step" loading="lazy"></iframe>

- Replication is not durability if nothing reaches stable storage; leader epochs and fencing stop stale leaders accepting writes.
- **Retention:** queues delete on ack; logs keep data for a time or size limit, or use **log compaction** (keep the latest value per key).

## 8. Throughput and backlogs

- **Batching** amortises network and disk overhead (higher throughput, slightly higher latency). Sequential appends and the OS page cache make Kafka fast.

:::note[Backlog]
If arrivals (λ) exceed processing (μ), lag grows. 12k/s in and 10k/s out grows the backlog by 2k/s, about 120k per minute.
:::

- **Signals:** ingress rate, successful consume rate, **consumer lag**, **age of oldest message**, retries, DLQ size, disk usage, publish p99, replication health.
- **Responses:** add consumers (if downstream can take it), add partitions, apply backpressure, rate limits or load shedding.

:::caution
A queue smooths spikes; it does **not** fix permanent under-capacity.
:::

## 9. Designing a distributed queue

**Requirements:** create/delete queues, send, receive, delete messages; durability, scalability, availability, and low latency.

**Single server** queues are simple but a single point of failure with limited capacity.

**Components**

- **Load balancer** in front of **front-end servers** that validate, authenticate, deduplicate, rate-limit and route requests.
- **Metadata service** (with a cache) storing queue names, owners, configuration and which cluster holds each queue.
- **Back-end** storing messages, either as a **primary-secondary** model (one primary per queue replicating to secondaries) or a **cluster of independent hosts** that replicate among themselves.
- **Ordering:** a front-end can stamp messages with sequence numbers or timestamps so the back-end can order them.

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/queue-architecture-diagram.html" title="Queue service: load balancer, front-end, metadata service and back-end queues" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/queue-metadata-diagram.html" title="Replicated metadata services behind a load balancer, backed by a metadata cluster" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/queue-cluster-hosts-diagram.html" title="A cluster of hosts with a metadata table of primary and secondary hosts per queue" loading="lazy"></iframe>

The metadata service keeps the mapping between queues and the nodes that hold them:

| Queue ID | Nodes |
| --- | --- |
| 101 | Node A, Node C |
| 103 | Node A, Node B |

## 10. Designing a pub/sub system

**API:** create topic, write(topic, message), subscribe(topic), read, unsubscribe, delete topic.

- **First attempt:** a queue per subscriber; every message copied to every queue. Simple but storage and writes multiply with subscribers.
- **Broker design:** messages stored once per topic (partitioned and replicated); a **cluster manager** tracks brokers and partitions; a **consumer manager** tracks each subscriber's offset and retention. Subscribers pull from their offset.
- Messages are deleted after a retention period rather than per subscriber.

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/pubsub-basic-diagram.html" title="Producers publish messages and every consumer receives them" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/pubsub-components-diagram.html" title="Pub-sub system: brokers, a cluster manager and a consumer manager" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/partition-replicas-diagram.html" title="Three partitions replicated across four brokers, each with one leader" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/message-queues-pubsub-and-event-logs/pubsub-detailed-diagram.html" title="Detailed pub-sub design: brokers, topics, registry, authorization, replication and stores" loading="lazy"></iframe>

## 11. RabbitMQ vs Kafka vs SQS

| | RabbitMQ | Kafka | SQS |
| --- | --- | --- | --- |
| Model | Exchanges route to queues; deleted on ack | Partitioned log; retained; offsets | Managed queue; deleted on delete |
| Consumers | Broker pushes with prefetch | Consumers pull and commit offsets | Consumers poll; visibility timeout |
| Routing | Direct, topic, fanout, headers | Topic + partition key | None (use SNS for fan-out) |
| Replay | Not native for classic queues | Yes, seek to any retained offset | No |
| Ordering | Per queue, weakened by redelivery and multiple consumers | Per partition | FIFO queues per message group |
| Best for | Task queues, complex routing | Event streaming, high volume, replay, many consumer groups | Simple managed job queues |

:::tip[Memory hooks]
RabbitMQ = route → queue → ack. Kafka = append → retain → replay.
:::

**Worked choices**

- Replayable click events for analytics and fraud → **Kafka**.
- Order fulfilment tasks with retries and routing → **RabbitMQ or SQS**.
- Benchmarks vary with payload, persistence and batching; do not quote fixed numbers.

## 12. Where it shows up in interviews

- Async work after a request (emails, transcoding, notifications).
- Fan-out (news feed workers, notification service).
- Event-driven microservices and CDC pipelines.
- Buffering bursty writes (ad clicks, metrics, logs).

**Failure drills**

| Failure | What it means | Response |
| --- | --- | --- |
| Consumer crashes after DB commit, before ack | Duplicate delivery | Idempotent handler |
| Producer times out | Ambiguous outcome | Retry with a message ID |
| Hot partition | Skewed key | Better key or salting |
| Growing lag | In > successful out | Compare rates, check downstream |

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · Name four reasons to put a queue between two services.</strong></summary>

**Answer:** Decouple them in time, buffer spikes, scale consumers independently, and retry durable messages after failures.

</details>

<details><summary><strong>02 · How does a log-based broker differ from a traditional queue?</strong></summary>

**Answer:** A queue deletes messages once acknowledged. A log appends and retains records; each consumer group keeps its own offset, so many groups can read independently and replay history.

</details>

<details><summary><strong>03 · How do you keep events for one order in sequence while processing many orders in parallel?</strong></summary>

**Answer:** Use order_id as the partition key so all its events land in one partition, which has a defined order, while other orders are spread across other partitions.

</details>

<details><summary><strong>04 · What limits parallelism in a Kafka consumer group?</strong></summary>

**Answer:** The number of partitions: each partition is consumed by one member of the group, so extra consumers beyond the partition count sit idle.

</details>

<details><summary><strong>05 · With acks=1, how can an acknowledged message be lost?</strong></summary>

**Answer:** The leader acks after writing locally, then crashes before followers copy the message; a follower becomes leader without it.

</details>

<details><summary><strong>06 · Queue depth keeps growing. What do you check before adding consumers?</strong></summary>

**Answer:** Compare arrival rate with successful processing rate, check the downstream dependency, retry storms and poison messages, and whether you are limited by partitions. More consumers will not help if the database behind them is the bottleneck.

</details>

<details><summary><strong>07 · When would you choose Kafka over RabbitMQ?</strong></summary>

**Answer:** For high-volume event streams that several consumer groups read independently and may replay (analytics, CDC, event sourcing). RabbitMQ suits task queues with per-message acks and flexible routing.

</details>

<details><summary><strong>08 · What is log compaction?</strong></summary>

**Answer:** Kafka keeps only the latest record per key (plus tombstones for deletes), so a topic can hold the current state of every key indefinitely without growing forever.

</details>

<details><summary><strong>09 · Why is a naive pub/sub design with one queue per subscriber expensive?</strong></summary>

**Answer:** Every message is copied to every subscriber's queue, multiplying writes and storage. A broker that stores each message once per topic and tracks per-subscriber offsets avoids this.

</details>

<details><summary><strong>10 · Does a broker ack to the producer mean the message was processed?</strong></summary>

**Answer:** No. It only means the broker stored it according to its durability settings. Processing happens later and is confirmed by the consumer's ack or offset commit.

</details>

---

**Sources:** your Distributed Messaging Queue notes (overview, Grokking design, patterns, broker comparison, pub/sub); DDIA ch. 11 (messaging systems, log-based brokers); van Steen, Distributed Systems, ch. 4 (message-oriented communication).
