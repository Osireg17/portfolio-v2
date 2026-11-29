---
title: Sagas
description: Keeping data consistent across services without distributed locks, using local transactions, compensating transactions, choreography and orchestration.
sidebar:
  order: 5
---

:::note[Key points]
- When one business action (checkout) changes data owned by several services, there is no single database transaction to cover it. Two-phase commit holds locks across services and blocks on a coordinator, so microservices avoid it.
- A **saga** is a sequence of **local transactions**, one per service, each committed immediately. Each step has a **compensating transaction**: a new write that semantically undoes it. If a step fails, compensations run for every committed step **in reverse order**.
- A saga ends in one of two states: everything committed, or everything that committed was compensated. In between, data is **eventually consistent**, and other readers can see partial results (mark records **PENDING**).
- **Choreography:** services react to each other's events; no coordinator. Loosely coupled, good for 2 to 4 steps, but the flow is implicit and hard to follow. **Orchestration:** a central orchestrator calls each step and records progress in a **saga log**. Visible and easier to handle errors, but the orchestrator must be highly available and can become a "god service".
- Every step and every compensation must be **idempotent** (replies get lost and steps are retried), and each step must publish its event via a **transactional outbox** (or a crash between commit and publish stalls the saga silently).
- Order steps so hard-to-undo actions come **last** (charge the card after reserving stock). Irreversible effects (emails) get a correcting action, not an undo. A compensation that keeps failing goes to a human.
- Costs: complexity (an undo for every rule), latency (network calls per step), extra writes (saga log, dedup records), and business semantics (a cancelled order is not the same as no order).
:::

## 1. The problem

Checkout: create an order, reserve stock, charge the customer. If any part fails, the whole operation should be undone.

- In a **monolith** this is one ACID transaction: atomic (all or nothing), consistent (constraints hold), isolated (others do not see half-done work), durable. Background: Transactions, Isolation and Concurrency Control.
- With **database per service**, Orders, Inventory and Payments each own their own database (see Database per Service). No service will let another hold a lock inside its database, and calls cross the network, so holding locks for the duration would be slow and fragile.

**Why not extend the transaction with two-phase commit?**

|  | Two-phase commit (2PC) | Saga |
| --- | --- | --- |
| How | Coordinator asks every participant to **prepare** (hold locks), then tells all to commit | Each step commits locally at once; failures trigger explicit compensations |
| Atomicity | Real all-or-nothing | Semantic: committed steps are undone by new writes |
| Isolation | Yes, locks held until commit | No: others can see intermediate state |
| Locks across services | Held for the whole protocol | None |
| Coordinator failure | Participants that voted yes are **blocked**, locks held, until it recovers | Orchestrator restarts from its saga log; choreography has no coordinator |
| Requires | Every participant supports XA / prepare (brokers, third-party APIs usually do not) | Only local transactions and messaging |
| Latency and throughput | Slowest participant holds everyone's locks | Each step is short |

Details of 2PC: Consensus, Coordination and Distributed Transactions. Building Microservices lists the options when one operation crosses a boundary: **try again later** (queue the failed part and retry, eventual consistency), **abort the entire operation** with compensating transactions, or a distributed transaction. A saga combines the first two.

## 2. What a saga is

> A sequence of local transactions. Each commits in its own service and triggers the next. If one fails, the saga runs the compensations of the steps that already committed, **last first**.

<iframe class="viz" src="/notes/viz/sagas/saga-chain-diagram.html" title="A saga: forward steps and compensations" loading="lazy"></iframe>

- **Local transaction:** an ordinary ACID transaction inside one service and its database.
- **Compensating transaction:** a new, normal write that reverses the business effect of one committed step. Only the service that made a change knows how to reverse it, so each service writes its own.

:::caution
A compensation is **not a rollback**: the original committed, and others may already have read it and acted on it.
:::

- **Outcome guarantee:** <mark>all steps committed, or all committed steps compensated.</mark> No third ending where some work silently stands.
- **Consistency model:** eventual. During the saga a reader can see the order but no payment yet. Mark such records with a **pending** status so readers know they are not final.

<iframe class="viz" src="/notes/viz/sagas/compensation-steps.html" title="A saga and its compensations" loading="lazy"></iframe>

## 3. Choreography vs orchestration

<iframe class="viz" src="/notes/viz/sagas/saga-choreography-diagram.html" title="Saga by choreography: events and compensation" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/sagas/saga-orchestration-diagram.html" title="Saga by orchestration" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/sagas/choreography-orchestration-steps.html" title="Choreography vs orchestration" loading="lazy"></iframe>

|  | Choreography | Orchestration |
| --- | --- | --- |
| Control | Decentralised: each service knows which event it reacts to and which it emits | Central orchestrator holds the sequence, calls each step, waits for the reply |
| Coupling | Services know event types, not each other | Orchestrator knows every participant; participants know nothing of the saga |
| Visibility | Flow is implicit, spread across services; hard to answer "where is order 42?" | Flow is explicit in one place; state in the saga log |
| Error handling | Each service must listen for failure events and compensate | Orchestrator runs compensations in order |
| Adding a step | Subscribe a new service (easy), but cycles and ordering get tangled | Change one place |
| Failure point | No single coordinator | Orchestrator must be highly available and durable |
| Risk | Event spaghetti; cyclic dependencies | A "god service" that holds all logic while others become anaemic CRUD (Building Microservices' warning) |
| Fits | Simple sagas, 2 to 4 steps | Complex sagas with many steps or branches |

:::caution
**With choreography,** add a **correlation id** to every event and build monitoring that reconstructs each saga's progress, or nobody can see where things stand.
:::

- Orchestration is often built on a workflow engine (Temporal, AWS Step Functions, Camunda) that persists the saga log and handles retries and timers.

## 4. Architecture: the moving parts

- **Local transactions** per service, each paired with a compensation.
- **Messaging** between steps: commands (orchestration) or events (choreography), carried by a broker. See Message Queues, Pub/Sub and Event Logs.
- **Saga log** (orchestration): records that a step is **starting** before it runs and its **outcome** after it returns, for every step and compensation. This lets the saga resume after a crash.
- **Pending states** in each service so partial results are visible as not final.

**Recovery after a crash**

<iframe class="viz" src="/notes/viz/sagas/saga-recovery-diagram.html" title="Recovering a saga after an orchestrator restart" loading="lazy"></iframe>

Example log: T1 Create order DONE, T2 Reserve stock DONE, T3 Charge card STARTED (no outcome). The orchestrator asks Payments whether charge for saga 81 happened before deciding to continue or compensate.

## 5. Inner workings and hard cases

- **Undo in reverse order.** Later steps are often built on state earlier steps created; compensating out of order can produce a state no step intended.
- **Compensations can fail too.** There is nothing beneath them, so they must be idempotent and retried; a failure that keeps repeating is raised to a person (dead-letter queue, operations screen). Building Microservices notes the same: retry, or let a background process or admin clean up.
- **Some effects cannot be undone** (an email sent, a parcel shipped). The compensation is a **correction** ("your order was cancelled"). Put such steps as late as possible so fewer steps can fail after them.

:::tip
**Order steps by how hard they are to undo.** Reserve stock (easy to release) before charging the card (refunds are harder, slower, cost fees).
:::

- A common framing: **compensatable** steps first, then the **pivot** step (the point after which the saga will not roll back, e.g. the charge), then **retriable** steps that are guaranteed to succeed eventually (send confirmation, update loyalty points) and are retried rather than compensated.

**Lack of isolation**

> Because each step commits immediately, other transactions see intermediate state. Typical anomalies: a dirty read (another flow reads stock that a later compensation will release), a lost update (a compensation overwrites a change made in between). Countermeasures:

| Countermeasure | Idea |
| --- | --- |
| Semantic lock | The pending status itself: other flows treat PENDING records as locked or provisional |
| Commutative updates | Design updates so order does not matter (debit and credit amounts rather than setting balances) |
| Reread value | Before overwriting, check the record has not changed since (optimistic check) |
| Ordering steps | Put reads and risky steps where an anomaly does the least harm |

## 6. Special considerations

| Consideration | What goes wrong | What to do |
| --- | --- | --- |
| Complexity | Every forward rule needs an undo rule (a discount on a cancelled order must also be reversed) | Keep sagas short; model the business process explicitly; prefer fewer service boundaries in one flow |
| Latency | Each step is a network call (plus messaging), much slower than one local transaction | Respond to the user early with a pending status; do non-critical steps asynchronously |
| Business consistency | Data is consistent, but a cancelled order is not the same as an order never placed (customer saw it, emails went out) | Design the user experience and messages for compensation; involve the business in defining undo semantics |
| Idempotency | A step runs, its reply is lost, the orchestrator retries: stock reduced twice | Every step and compensation takes a saga/step id and records it; repeats return the stored result |
| Publishing the event | Step commits to its DB, then crashes before sending the message: saga stalls with no error (dual write) | **Transactional outbox**: write the message in the same local transaction; a relay publishes it |
| Extra load | Saga log writes before and after every step; dedup records in every service | Size for it; use a workflow engine or durable log designed for it |
| Timeouts | A participant never replies; saga hangs | Per-step deadlines; on timeout, query status, then retry or compensate |
| Observability | Hard to tell what state a saga is in | Correlation id on every message, saga state queryable, alerts on stuck sagas |

Idempotency keys and the outbox are covered in Delivery Guarantees, Idempotency and the Outbox. Events and choreography in general: Event-Driven Architecture and Pub/Sub.

## 7. Examples

| System | Steps | Failure and compensation |
| --- | --- | --- |
| E-commerce checkout | Create order (pending) → reserve stock → charge card → confirm | Charge fails: release stock, cancel order. Charge placed last because refunds are harder than releasing stock |
| Travel booking | Reserve flight → book hotel → rent car (often different companies) | Car unavailable: cancel hotel, cancel flight |
| Food delivery | Create order → restaurant confirms → assign courier → take payment | Restaurant out of an item: cancel order, refund or void payment |
| Inter-bank transfer | Debit sending bank → credit receiving bank | Credit fails: re-credit the sender. A transfer between two accounts in one service needs no saga: one local transaction covers it |

## 8. Where it shows up in interviews

- Any design where one action touches several services' data: e-commerce checkout, ride booking (reserve driver, charge), ticketing (hold seat, pay, issue ticket), payments and wallets.
- Strong answer: "Each service owns its data, so checkout is a saga. I'd orchestrate it because it has several steps and I want one place that knows the state. Order is created PENDING, stock reserved, card charged last; if the charge fails, release stock and cancel the order. Every step is idempotent on a saga id and publishes via an outbox, and the orchestrator persists a saga log so it can resume after a crash."
- Follow-ups: "Why not 2PC?" (blocking, locks across services, participants lack XA). "What if a compensation fails?" (retry idempotently, then human). "What does the user see meanwhile?" (pending status). "Choreography or orchestration?" (step count, visibility). "Isolation?" (semantic lock via pending status).

:::danger[Common mistakes]
- Calling compensation a rollback.
- Forgetting idempotency.
- Publishing events outside the local transaction.
- Charging money first.
- No plan for irreversible steps.
- Choreography with ten steps and no correlation id.
- Using a saga where one service could own the whole operation.
:::

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · What is a saga, in one sentence?</strong></summary>

**Answer:** A sequence of local transactions, one per service, each committed immediately, where every step has a compensating transaction that is run in reverse order if a later step fails.

</details>

<details>
<summary><strong>02 · Why can't a microservices checkout just use one ACID transaction?</strong></summary>

**Answer:** Each service owns its own database, so no single database controls all the writes, and services will not let others hold locks inside their databases. Holding locks across network calls would also be slow and fragile.

</details>

<details>
<summary><strong>03 · Why do microservices usually avoid two-phase commit?</strong></summary>

**Answer:** Participants hold locks from prepare until commit, so the slowest one holds everyone up, and if the coordinator fails after prepare, participants are blocked with locks held. Many participants (brokers, third-party APIs) do not support it at all.

</details>

<details>
<summary><strong>04 · How is a compensating transaction different from a rollback?</strong></summary>

**Answer:** A rollback discards uncommitted work. A compensation is a new committed write that reverses the business effect of a step that already committed and may already have been seen or acted on by others.

</details>

<details>
<summary><strong>05 · What are the only two ways a saga can end?</strong></summary>

**Answer:** Every step committed, or every step that committed has been compensated. There is no ending where part of the work silently stands.

</details>

<details>
<summary><strong>06 · Why do compensations run in reverse order?</strong></summary>

**Answer:** Later steps are often built on state created by earlier ones. Undoing an earlier step first can leave data in a state no step intended.

</details>

<details>
<summary><strong>07 · Compare choreography and orchestration.</strong></summary>

**Answer:** Choreography: services publish and react to events with no coordinator; loosely coupled and good for short sagas, but the flow is implicit and hard to monitor. Orchestration: a coordinator calls each step and records progress; explicit and easier to handle errors, but it must be highly available and can turn into a god service.

</details>

<details>
<summary><strong>08 · What is the saga log and how does it enable recovery?</strong></summary>

**Answer:** The orchestrator records each step as STARTED before running it and its outcome afterwards. After a crash it reads the log; for a step started without an outcome, it asks that service what happened, then continues or compensates.

</details>

<details>
<summary><strong>09 · Why must saga steps be idempotent? Give an example.</strong></summary>

**Answer:** A step can succeed but its reply be lost, so the orchestrator retries. Without idempotency, inventory might be reduced twice. Steps take a saga/step id, record it, and return the stored result for repeats.

</details>

<details>
<summary><strong>10 · A step commits locally, then crashes before publishing its event. What happens and how do you prevent it?</strong></summary>

**Answer:** The saga stalls with no error because the next step never hears about it (the dual write problem). Write the event to an outbox table in the same local transaction and have a relay publish it.

</details>

<details>
<summary><strong>11 · In checkout, why charge the card last?</strong></summary>

**Answer:** Refunding a charge is slower, costlier and more visible than releasing reserved stock or cancelling a pending order. Putting the hardest-to-undo step last means fewer steps can fail after it.

</details>

<details>
<summary><strong>12 · What are compensatable, pivot and retriable steps?</strong></summary>

**Answer:** Compensatable steps come first and can be undone. The pivot is the go/no-go step after which the saga will not roll back (often the charge). Retriable steps follow and are retried until they succeed rather than compensated (send confirmation, award points).

</details>

<details>
<summary><strong>13 · A compensation itself keeps failing. What do you do?</strong></summary>

**Answer:** Compensations must be idempotent so they can be retried with backoff. If it keeps failing, park it (dead-letter queue) and alert a person or run a clean-up process; there is no undo beneath the undo.

</details>

<details>
<summary><strong>14 · How do you handle a step that cannot be undone, like sending an email?</strong></summary>

**Answer:** Its compensation is a correction (a second email stating the new position). Place such steps as late as possible, ideally after the pivot.

</details>

<details>
<summary><strong>15 · What isolation problem do sagas have, and name two countermeasures.</strong></summary>

**Answer:** Each step commits immediately, so other flows can read intermediate state that a later compensation will reverse, or overwrite it. Countermeasures: a semantic lock via a PENDING status, commutative updates, rereading the value before overwriting, and ordering steps to minimise harm.

</details>

<details>
<summary><strong>16 · What does "business consistency" mean as distinct from data consistency in a saga?</strong></summary>

**Answer:** After compensation the data is consistent, but the business outcome differs from never having started: the customer saw an order and got emails, then a cancellation. The user experience and messaging for compensation have to be designed deliberately.

</details>

<details>
<summary><strong>17 · List four costs of using sagas.</strong></summary>

**Answer:** Complexity (an undo for every forward rule), latency (network calls and messaging per step), extra load (saga log and dedup writes), and loss of isolation (visible intermediate state). Plus observability work to see where each saga is.

</details>

<details>
<summary><strong>18 · A transfer between two accounts in the same service: saga or not?</strong></summary>

**Answer:** Not. One local ACID transaction covers both writes. Sagas are only for business actions whose data lives in different services or systems, such as transfers between two banks.

</details>

<details>
<summary><strong>19 · With choreography, how do you answer "where is order 42?"</strong></summary>

**Answer:** Put a correlation id (saga or order id) on every event and build a tracker or monitoring view that reconstructs each saga's state from the events, with alerts for sagas that stop progressing.

</details>

<details>
<summary><strong>20 · A payment step never replies. How does the saga avoid hanging?</strong></summary>

**Answer:** Each step has a deadline. On timeout the orchestrator queries the payment's status using the same idempotency id, then continues if it succeeded, or retries or compensates if it did not.

</details>

---

**Sources:** your microservices course lessons on the Saga Pattern (introduction, the problem with traditional transaction models, the solution, architecture, inner workings, performance implications and special considerations, system design examples); Building Microservices ch. 4 (orchestration vs choreography) and ch. 5 (transactional boundaries: try again later, abort with compensating transactions, distributed transactions); DDIA ch. 7 and 9 (retrying aborted transactions, two-phase commit). Step types and isolation countermeasures follow Chris Richardson's microservices saga patterns.
