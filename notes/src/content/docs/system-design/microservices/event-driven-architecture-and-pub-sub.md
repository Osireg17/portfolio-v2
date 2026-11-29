---
title: "Event-Driven Architecture and Pub/Sub"
description: Producers, consumers and event channels, the anatomy of an event, pub/sub, choreography vs orchestration, the challenges of events, and when to prefer synchronous calls.
sidebar:
  order: 6
---

:::note[Key points]
- In an event-driven system, **producers** announce that something happened; **consumers** react; an **event channel** (broker or log) connects them. Producers do not know who listens.
- An **event** is an immutable fact with an ID, type, timestamp, source and lean payload.
- **Pub/sub** decouples in space (no one knows the other's identity) and, with storage, in time (they need not run together).
- **Choreography** (services react to each other's events) vs **orchestration** (a central coordinator sends commands). Choreography is loosely coupled but hard to follow; orchestration is explicit but central.
- Costs: eventual consistency, ordering, duplicates, debugging. Use correlation IDs and tracing, partition by entity, idempotent consumers, DLQs.
- Event types: **notification** ("something changed, ask me"), **event-carried state transfer** (full data in the event), **event sourcing** (events are the source of truth).
:::

## 1. Roles

- **Producers:** detect a state change and publish it, fire and forget. The Order service announces OrderPlaced.
- **Consumers:** subscribe to event types and run their own logic. The Notification service sends the confirmation email.
- **Event channel:** a queue, log or bus that reliably delivers events to every interested consumer.

## 2. Anatomy of an event

<iframe class="viz" src="/notes/viz/event-driven-architecture-and-pub-sub/producer-queue-consumer-diagram.html" title="Producer, queue and consumer" loading="lazy"></iframe>

- **Header:** event ID (for deduplication), timestamp, type (past tense: UserRegistered), source, correlation ID, schema version.
- **Payload:** the data needed to act. Keep it lean, but include enough that consumers do not all call back to the producer.

> Events are immutable facts, named in the past tense (UserRegistered). Commands (DebitCustomer) are requests that may be refused.

**Kinds of event (Building Microservices / Fowler):**

- **Event notification:** a thin event; consumers call back for details. Low coupling on data, more load on the producer.
- **Event-carried state transfer:** the event carries the data, so consumers keep a local copy and stay available when the producer is down (DDIA: keep a local copy of exchange rates instead of calling the rate service on every purchase).
- **Event sourcing:** the stream of events is the system of record. See CQRS and Event Sourcing.

## 3. Pub/sub

- **Publishers** post to topics without knowing subscribers; **subscribers** register interest without knowing publishers; the **broker** matches and delivers.
- **Topic-based** filtering is simple and fast; **content-based** (predicates on fields) is flexible but harder to scale.
- Caution: matching events to many subscriptions can itself become a bottleneck.

<iframe class="viz" src="/notes/viz/event-driven-architecture-and-pub-sub/pub-sub-steps.html" title="A publisher emitting to a topic with independent subscribers" loading="lazy"></iframe>

**Coupling (van Steen)**

| Style | Temporal (both must run) | Referential (sender knows receiver) |
| --- | --- | --- |
| Direct calls | Coupled | Coupled |
| Mailboxes | Decoupled | Coupled |
| Event-based pub/sub | Coupled | Decoupled |
| Shared data space | Decoupled | Decoupled |

:::note
**Pub/sub vs work queue:** pub/sub gives every subscriber a copy; a queue gives each message to one worker. Kafka does both: each consumer group gets every message, and within a group partitions are shared.
:::

- Uses: microservice integration, notifications, chat (topic per conversation), IoT telemetry, live prices.

## 4. Choreography vs orchestration

**Choreography (broker topology):** no central brain; each service reacts to events it cares about.

- Like a dance troupe that knows its cues.
- Very decoupled; add new consumers without touching producers.
- The business flow is not written down anywhere, which makes it hard to understand, monitor and change.

**Orchestration (mediator topology):** a coordinator receives the trigger and sends commands in order (charge payment, then reserve stock, then ship).

- Like a conductor.
- The workflow is explicit, easy to monitor and to add compensation to.
- The orchestrator can become a bottleneck and a coupling point; keep business logic in the services.

:::tip
**Rule of thumb (Building Microservices):** choreography for loose coupling; orchestration for complex long-running processes (often sagas).
:::

<iframe class="viz" src="/notes/viz/event-driven-architecture-and-pub-sub/choreography-orchestration-diagram.html" title="Choreography versus orchestration" loading="lazy"></iframe>

## 5. Challenges and fixes

- **Debugging:** one action triggers a chain across services. Pass a **correlation ID** in every event and use distributed tracing (Jaeger, Zipkin) and central logs.
- **Eventual consistency:** inventory is not updated the instant an order is placed. Design the UI and rules to tolerate it ("order received", then "confirmed").
- **Ordering:** partition by entity ID so events for one order stay in order; handle out-of-order arrival with versions.
- **Duplicates and loss:** at-least-once delivery, idempotent consumers deduping by event ID, outbox on the producer side, DLQs for poison events.
- **Schema evolution:** <mark>events are a contract.</mark> Add fields, do not remove or rename; version types; use a schema registry (Avro, Protobuf) and keep backward and forward compatibility (DDIA ch. 4).
- **Replay:** with a log-based broker a new consumer can start from the beginning, or you can reprocess after fixing a bug.

## 6. Events vs synchronous calls

| | Synchronous calls | Events |
| --- | --- | --- |
| Coupling | Caller knows and waits for callee | Producer does not know consumers |
| Availability | Callee down = caller fails | Consumers can be down; events wait |
| Latency | Answer now | Effects happen later |
| Consistency | Easier to reason about | Eventual |
| Visibility | Call stack | Needs tracing |

:::tip
**Rule of thumb:** synchronous call when the user needs the answer now (is this username free?); events for side effects and integration (send email, update search, analytics).
:::

## 7. Where it shows up in interviews

:::tip[Say it in the interview]
"Order service publishes OrderPlaced via an outbox; payment, inventory and notification consume it."
:::

- Notification systems, activity feeds, analytics pipelines, CDC.
- Splitting a monolith: events let new services react without changing the old code.

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · Describe the three roles in an event-driven architecture.</strong></summary>

**Answer:** Producers publish facts about state changes without knowing who listens; consumers subscribe and react; the channel (queue, log or bus) delivers events reliably.

</details>

<details><summary><strong>02 · What belongs in an event, and why name it in the past tense?</strong></summary>

**Answer:** An ID, type, timestamp, source, correlation ID, version and a lean payload. Past tense signals an immutable fact that already happened, unlike a command that may be rejected.

</details>

<details><summary><strong>03 · Event notification vs event-carried state transfer?</strong></summary>

**Answer:** A notification only says something changed, so consumers call back for details. State transfer includes the data, so consumers keep local copies and do not depend on the producer being up.

</details>

<details><summary><strong>04 · Choreography vs orchestration: trade-offs and when to use each.</strong></summary>

**Answer:** Choreography is loosely coupled and easy to extend but the end-to-end flow is implicit and hard to debug. Orchestration makes the flow explicit and easier to monitor and compensate, but the orchestrator is central. Use choreography for simple reactions, orchestration for long multi-step processes.

</details>

<details><summary><strong>05 · How do you debug a request that fans out through events across ten services?</strong></summary>

**Answer:** Propagate a correlation ID in every event and log line, and use distributed tracing to reconstruct the path.

</details>

<details><summary><strong>06 · Topic-based vs content-based subscriptions?</strong></summary>

**Answer:** Topic-based routes by topic name (simple, fast). Content-based routes by predicates on event fields (flexible, more expensive to match and scale).

</details>

<details><summary><strong>07 · How do you keep events for one order in order while scaling consumers?</strong></summary>

**Answer:** Partition by order ID so all its events go to one partition, processed by one consumer at a time; other orders are processed in parallel on other partitions.

</details>

<details><summary><strong>08 · How do you change an event's schema without breaking consumers?</strong></summary>

**Answer:** Only add optional fields; never remove or rename in place; version the event type; use a schema registry that checks backward and forward compatibility; migrate consumers before removing anything.

</details>

<details><summary><strong>09 · When should you use a synchronous call instead of an event?</strong></summary>

**Answer:** When the caller needs the answer to continue (validating a username, pricing a basket). Use events for side effects that can happen later.

</details>

---

**Sources:** your Architectural Styles and Strategies (Event-Driven Architecture, Publish and Subscribe, Broker Pattern) notes; Building Microservices, ch. 4 and 6; DDIA ch. 4 and 11; van Steen, Distributed Systems, ch. 2.
