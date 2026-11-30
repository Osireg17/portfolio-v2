---
title: Delivery Guarantees, Idempotency and the Outbox
description: At-most-once, at-least-once and exactly-once effects, idempotency patterns, retries with backoff and dead-letter queues, the dual-write problem and the transactional outbox.
sidebar:
  order: 2
---

:::note[Key points]
- **At-most-once** (may lose), **at-least-once** (may duplicate; the usual choice), **exactly-once effect** (at-least-once plus deduplication).
- A crash between doing the work and acknowledging it causes a redelivery, so **handlers must be idempotent**.
- Idempotency patterns: set final values, **idempotency key + unique constraint** in the same transaction, **pass the key to external providers** (Stripe), **state-machine guards** (UPDATE ... WHERE status = 'created').
- Check-then-act is unsafe: two workers both pass the check.
- **Dual writes** (save to DB, then publish) can lose one side. The **transactional outbox** writes the event in the same DB transaction; a relay (polling or CDC) publishes it. Duplicates are still possible, so consumers dedupe by event ID.
- Retries: bounded, **exponential backoff with jitter**; after the budget, send to a **dead-letter queue**.
:::

## 1. Delivery semantics

| Guarantee | What can happen | How |
| --- | --- | --- |
| At-most-once | Lost, never duplicated | Ack before processing; never retry |
| At-least-once | Never lost (if durable), may be duplicated | Retry until acked; ack after processing |
| Exactly-once effect | Side effect happens once despite retries | At-least-once + idempotent handling or transactional coordination |

> **Why exactly-once delivery is impossible in general:** the receiver must both do the work and report it, and a crash can fall between them; after recovery nobody knows which side of the gap it was on.

:::caution[Crash window]
Worker updates the database, crashes before acking; the broker redelivers; the update happens twice unless idempotent.
:::

**Kafka exactly-once:** idempotent producers plus transactions give exactly-once processing within Kafka read-process-write pipelines. It does not make an email or a card charge happen once.

:::tip
Be explicit about the boundary: exactly-once delivery is **not** exactly-once business processing.
:::

## 2. What idempotency means

> Running an operation again has the same effect as running it once. An elevator button pressed six times calls one elevator.

- **Naturally idempotent:** set status = paid; PUT a full resource; delete by ID.
- **Not idempotent:** add £40 to a balance; charge a card; send an email; append to a list.
- **Where duplicates come from:** consumer crash before ack; client retry after an ambiguous timeout; producer republish after restart; webhook redelivery; outbox relay retries.

## 3. The unsafe approach: check then act

1. Worker A checks payments for order 4471: none.
2. Worker B checks: none.
3. Both charge the customer.

:::danger
The read and write are separate. An in-memory set of seen IDs also fails (not shared; lost on restart). **The decision and the write must be atomic.**
:::

## 4. Pattern A: Idempotency key + unique constraint

- **Key:** Stable ID for the **logical operation** (e.g. `order-4471-charge`), reused on every retry. Never generate a new key per attempt.
- **Atomic transaction:** Insert the key into `processed_operations` (unique constraint) and apply the business change **in the same DB transaction**.
  - It is also wise to add a state when dealing with timeouts. **Key lifecycle is driven by outcome, not by wall-clock retry windows.**
  - Retry windows bound *automatic* retries; they do not authorize key expiry while the outcome is unknown.
- **Duplicates:** If the key already exists, skip the business change. Ack the message only after the transaction commits.
- **Crash safety:** If processing commits but the consumer crashes before acking, redelivery is harmless because the key already exists.
- **Retention:** Keep keys for as long as retries or replays are possible. Scope keys appropriately (e.g. per tenant).

```sql
BEGIN;

INSERT INTO processed_operations (key)
VALUES ('order-4471-charge')
ON CONFLICT DO NOTHING
RETURNING key;

-- Only if a row was inserted:
UPDATE accounts SET balance = balance - 40 WHERE id = 7;

COMMIT;
-- Ack only after commit
```

**Important:** Check whether the insert succeeded before running the update. `ON CONFLICT DO NOTHING` avoids aborting the transaction on duplicates.

### API idempotency keys (Stripe style)

- Client sends an `Idempotency-Key` header, reused on retries.
- Server stores **key → request hash + response**. Retries return the original result without re-executing the operation.
- Same key + different request parameters → reject.
- Keys expire after a defined window (e.g. 24 hours).
- **Concurrent retries:** Only one request executes; others wait or receive an "in progress" response.
- Store the idempotency result consistently with the business transaction to avoid partial completion.

## 5. Pattern B: Pass the key to external providers

> A card charge happens outside your DB transaction, so a local unique constraint cannot prevent duplicate external charges.

1. Create a local payment record (`pending`) with a stable idempotency key.
2. Call the provider with **the same key on every retry**.
3. Provider deduplicates requests and returns the original charge result.
4. Persist the provider's charge ID and update payment status atomically.
5. **Crash after provider success but before DB commit?** Retry with the same key to recover the original result without charging twice.

**Caveats:**

- Provider idempotency is typically limited to a retention window. Don't assume indefinite deduplication.
- If the provider offers no idempotency, use status lookups and reconciliation before retrying ambiguous requests. Exactly-once cannot be guaranteed.

## 6. Pattern C: State-machine guard

```txt
UPDATE orders
SET status = 'paid'
WHERE id = 4471 AND status = 'created';
```

- **Conditional transition:** Only `created → paid` is allowed. Duplicates or stale events cannot overwrite later states (e.g. `shipped → paid`).
- **Atomicity:** The conditional update prevents concurrent consumers from applying the same transition twice.
- **Check affected rows:** One row = successful transition; zero = already processed, invalid state, or missing order.
- **Downstream effects:** Trigger only when the transition succeeds. Record events in an **outbox within the same transaction** to avoid losing or duplicating side effects.

**Key distinction:** Pattern A deduplicates by **operation ID**; Pattern C protects **valid state transitions**. They can be combined.

## Summary

| Pattern | Enforced by | Best for |
| --- | --- | --- |
| Set final value | Operation semantics | Replace or set operations |
| Idempotency key + unique constraint | Database transaction | Side effects in your own database |
| Provider idempotency key | External provider | Payments and external APIs that support it |
| State-machine guard | Conditional update | Orders, workflows, lifecycles |

<iframe class="viz" src="/notes/viz/delivery-guarantees-idempotency-and-the-outbox/idempotency-steps.html" title="Idempotency strategies on a duplicate delivery" loading="lazy"></iframe>

**Try it:** compare check-then-act, database deduplication, provider idempotency and state-machine guards on duplicate payment delivery.

## 7. Retries, backoff and dead-letter queues

- **Visibility timeout / lease:** a delivered message is hidden from other workers until acked; if the lease expires, it is redelivered. Long tasks extend the lease. It reduces, not eliminates, duplicates.
- **Retry transient errors only**, with a bounded number of attempts and **exponential backoff plus jitter** so retries do not arrive in synchronised waves.
- **Poison messages** (malformed, always fail) block progress. After the retry budget, move to a **DLQ** with payload, message ID, error, attempt count, timestamps and source queue, and have a safe replay procedure.
- Retry topics with increasing delays (retry-1m, retry-10m) keep the main queue flowing.
- Isolate messages from a persistently failing producer in a lower-priority channel.

<iframe class="viz" src="/notes/viz/delivery-guarantees-idempotency-and-the-outbox/retry-dlq-flow-diagram.html" title="Failed messages are retried a limited number of times, then moved to a dead-letter queue" loading="lazy"></iframe>

## 8. The dual-write problem

```py
def place_order(order):
    db.save(order)
    broker.publish("orders", OrderPlaced(order))
```

- Save then publish: crash in between, the order exists but nobody hears about it.
- Publish then save: the warehouse gets an event for an order that never committed.
- Publish inside an open transaction: the publish can succeed and the commit fail; a slow broker holds DB resources.
- In-memory retries are lost on crash; 2PC between a database and a broker is usually unavailable or too costly.

<iframe class="viz" src="/notes/viz/delivery-guarantees-idempotency-and-the-outbox/dual-write-failures-diagram.html" title="Dual write: stopping between saving and publishing loses the event or creates a ghost" loading="lazy"></iframe>

## 9. Transactional outbox

> Put the intent to publish in the same database transaction as the business change.

1. Begin transaction.
2. Write the order.
3. Insert an outbox row with a **stable event ID**, aggregate ID, type and payload.
4. Commit both together.
5. A relay reads committed outbox rows and publishes them.
6. After the broker acks, mark the row sent (or advance a position).

<iframe class="viz" src="/notes/viz/delivery-guarantees-idempotency-and-the-outbox/outbox-pattern-diagram.html" title="Transactional outbox: one transaction writes the order and the event, a relay publishes it" loading="lazy"></iframe>

:::caution[Duplicates are still possible]
The relay publishes, the broker acks, the relay crashes before marking sent, and on restart publishes again. Publish-then-mark gives duplicates; mark-then-publish could lose events. So **consumers dedupe by the event ID** generated when the outbox row was inserted.
:::

<iframe class="viz" src="/notes/viz/delivery-guarantees-idempotency-and-the-outbox/relay-crash-order-diagram.html" title="The same relay crash with publish and mark in either order" loading="lazy"></iframe>

**Relay options**

| Approach | How | Trade-off |
| --- | --- | --- |
| Polling publisher | Query unsent rows in batches | Simple; polling delay and DB load |
| Change data capture | Stream the DB's commit log (Debezium) | Lower latency, no polling; more infrastructure |

- Keep per-entity order: publish with the aggregate ID as the partition key, from a single ordered relay per partition.
- Broker outage: the outbox grows (200 orders/s × 10 min = 120,000 rows) while orders keep committing; the relay catches up later.
- Monitor the age of the oldest unpublished event, not just whether the relay is alive.

<iframe class="viz" src="/notes/viz/delivery-guarantees-idempotency-and-the-outbox/outbox-crash-steps.html" title="The transactional outbox and crash windows" loading="lazy"></iframe>

**Try it:** change the strategy and crash point, step through, then retry to see why duplicates remain possible.

**Inbox pattern (consumer side):** record received event IDs in an inbox table in the same transaction as the handler's changes, which is Pattern A applied to messages.

**Change data capture without an outbox:** stream row changes straight from the database log. Simpler for replication to caches and search, but exposes your table structure as the event format; the outbox lets you publish clean domain events.

## 10. Where it shows up in interviews

- **Payments / Stripe-like system:** idempotency keys on the API, provider keys, ledger with unique constraints, outbox for events.
- **Order processing and sagas:** outbox to publish reliably, idempotent consumers, DLQ for failures.
- **Notification system:** at-least-once delivery, dedupe so users do not get the same push twice.
- **Keeping search, caches and analytics in sync:** CDC or outbox.

:::tip[Say it in the interview]
"We use at-least-once delivery, so duplicates are possible. I derive a stable idempotency key from the logical operation, enforce it with a unique constraint in the same transaction as the write, pass it to external providers, and ack only after durable success. Events are published through an outbox so a commit can never lose its event."
:::

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · Why do most systems choose at-least-once delivery?</strong></summary>

**Answer:** Losing messages is usually worse than duplicates, and duplicates can be made harmless with idempotent handling. At-most-once is only acceptable for loss-tolerant data such as some metrics.

</details>

<details><summary><strong>02 · A worker commits to the database and crashes before acking. What happens and how do you make it safe?</strong></summary>

**Answer:** The broker redelivers the message and the work runs again. Make the handler idempotent: record the message ID with a unique constraint in the same transaction as the change, and skip duplicates.

</details>

<details><summary><strong>03 · Why does check-then-act fail with duplicate consumers?</strong></summary>

**Answer:** Both consumers can read "not processed" before either writes, so both perform the side effect. The check and the write must be one atomic operation.

</details>

<details><summary><strong>04 · Why must the idempotency key represent the logical operation, not the attempt?</strong></summary>

**Answer:** A retry must carry the same key to be recognised as a duplicate. A fresh key per attempt makes every retry look new.

</details>

<details><summary><strong>05 · What does a database transaction protect when your handler also calls a payment provider?</strong></summary>

**Answer:** Only the local database changes. The external charge is outside it, so you need the provider's idempotency key to stop a second charge on retry.

</details>

<details><summary><strong>06 · When can a state-machine guard replace a deduplication table?</strong></summary>

**Answer:** When the operation is a state transition on an entity: a conditional update (WHERE status = 'created') only succeeds once, and duplicates or late events change nothing.

</details>

<details><summary><strong>07 · Explain the dual-write problem with an order service.</strong></summary>

**Answer:** The service saves the order and then publishes OrderPlaced as two separate writes. A crash between them leaves an order with no event, or (in the other order) an event for an order that never committed.

</details>

<details><summary><strong>08 · How does the transactional outbox fix dual writes, and what does it not fix?</strong></summary>

**Answer:** The event is written in the same transaction as the order, so a commit always includes its event; a relay publishes it later. It does not prevent duplicate publication, so consumers must still dedupe by event ID.

</details>

<details><summary><strong>09 · Polling relay vs CDC: trade-offs?</strong></summary>

**Answer:** Polling is simple but adds delay and database load. CDC streams the commit log with low latency and no polling, but needs extra infrastructure such as Debezium and careful recovery.

</details>

<details><summary><strong>10 · What is a poison message and how do you handle it?</strong></summary>

**Answer:** A message that always fails (malformed, triggers a bug). After a bounded number of retries with backoff, move it to a dead-letter queue with its error details, alert, fix, and replay safely.

</details>

<details><summary><strong>11 · Why add jitter to retry backoff?</strong></summary>

**Answer:** Without it, many clients that failed together retry at the same moments and hit the recovering service in synchronised waves.

</details>

<details><summary><strong>12 · Does Kafka's exactly-once mean your emails are sent once?</strong></summary>

**Answer:** No. It covers reading from and writing to Kafka within a transaction. External side effects like emails or charges still need idempotency.

</details>

---

**Sources:** your Distributed Messaging Queue notes (delivery semantics, retries and DLQ, Idempotency Patterns, Transactional Outbox) and Networking Essentials (RPC failure semantics); DDIA ch. 11 and 12; Building Microservices, ch. 4 and 6; van Steen, Distributed Systems, ch. 8.
