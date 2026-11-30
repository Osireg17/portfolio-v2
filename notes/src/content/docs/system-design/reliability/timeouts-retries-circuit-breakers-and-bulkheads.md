---
title: Timeouts, Retries, Circuit Breakers and Bulkheads
description: Resilience patterns for remote calls. Failure vocabulary and detection, timeouts and deadlines, retries with backoff and jitter, idempotency keys, cascading failures, circuit breakers, bulkheads and the order to add them.
sidebar:
  order: 1
---

:::note[Key points]
- Assume any remote call can fail, hang, or succeed without telling you. Silence is ambiguous.
- **Timeouts** on every network call, set just above the dependency's p99.
- **Retries** only for transient errors, with **exponential backoff and jitter**, capped attempts and a retry budget (retries multiply through layers).
- Retries are only safe for **idempotent** operations; use idempotency keys for the rest.
- **Circuit breakers** (closed → open → half-open) stop calling a failing dependency so callers fail fast and it can recover.
- **Bulkheads** give each dependency its own pool so one slow dependency cannot exhaust all threads.
- Watch for **cascading failures** and the **thundering herd** on recovery.
- "What happens when this goes down?" → detect, contain, degrade, recover, stay correct.
:::

## Which pattern for which problem

| What you are seeing | Reach for | Because |
| --- | --- | --- |
| Calls that hang and tie up threads | **Timeout** | Bounds every wait; nothing else works without it |
| One slow dependency starving calls to the others | **Bulkhead** | Caps how much of the pool each dependency can take |
| A brief blip: one 503, a dropped connection | **Retry** with backoff and jitter | Transient faults usually clear on their own |
| A retried write might apply twice | **Idempotency key** | The server returns the stored result for a repeat |
| A dependency that is down for minutes, not seconds | **Circuit breaker** with a fallback | Fail fast, stop hammering it, give the user something useful |
| The whole service is saturated | **Load shedding** or rate limiting | Protect critical work (section 9) |

## 1. Vocabulary

- **Fault** (cause: bad cable, bug)
- **Error** (wrong state: corrupted packet)
- **Failure** (the system does not do what it promised)
- Faults are **transient** (once), **intermittent** (come and go) or **permanent**. Retries fix the first two, not the third.
- Redundancy masks faults: extra information (checksums), extra time (retries), extra hardware (replicas).
- Availability = MTTF / (MTTF + MTTR): fail less often or recover faster. Fast automatic recovery is usually cheaper.

**Failure types**

| Type | What happens |
| --- | --- |
| Crash | Halts silently |
| Omission | Request or reply lost |
| Timing | Answer arrives too late |
| Response | Wrong answer |
| Byzantine | Anything |

:::caution
The dangerous everyday omission: the server **did the work** but the reply never arrived.
:::

## 2. Detecting failure

> A crashed server, a slow server and an unreachable one look the same; a timeout is a guess.

- **Probing** (health checks) and **heartbeats** (nodes announce themselves).
- Reduce false alarms: require several misses, lengthen timeouts for nodes that turned out alive, ask other nodes whether they can reach the suspect.

<iframe class="viz" src="/notes/viz/timeouts-retries-circuit-breakers-and-bulkheads/detect-failure-diagram.html" title="A timeout is a guess: asking other nodes tells a link problem from a real failure" loading="lazy"></iframe>

## 3. Timeouts

**What**

A limit on how long a caller waits for a remote call before giving up. A timeout is a guess (section 2), not proof that the work failed.

**Where**

- On every network call: service to service, database and cache clients, third-party APIs.
- Each layer sets its own, shorter than the layer above.

**How**

Set each timeout from two numbers:

1. How fast the dependency normally answers (promotions answers 99% within 120 ms, so 200 ms leaves a margin). In practice, a little above its p99.
2. How much time the caller has left.

:::tip
Timeouts must **shrink as calls go deeper**: gateway 2 s for the whole checkout → checkout gives pricing 800 ms → pricing gives promotions 200 ms.
:::

- Propagate **deadlines**: pass the remaining time budget downstream so work that cannot finish in time is abandoned instead of wasted.

:::caution
**Never trust library defaults**; many are 30 s or infinite.
:::

**When**

Always. There is no remote call where waiting forever is the right choice. It is the first pattern to add, because bulkheads, retries and breakers all need a bounded wait to work.

**Why**

Without one, a slow dependency ties up threads and connections until the caller is down too.

:::note
**A slow dependency is worse than a dead one.** A dead service refuses the connection in milliseconds and frees the thread. A slow one holds a thread or connection in every caller above it for seconds.
:::

**Example scenario**

:::danger[Course incident]
A clothing store's promotions database slowed from 20 ms to 5 s.

- Pricing's threads filled with calls waiting on promotions.
- Then checkout's threads filled waiting on pricing.
- Within three minutes every checkout failed, including the nine in ten with no discount code. Forty-minute outage.
- The app gave up at 10 s while pricing used a library default of 30 s, working for users who had already left.
:::

<iframe class="viz" src="/notes/viz/timeouts-retries-circuit-breakers-and-bulkheads/timeouts-deadlines-steps.html" title="A slow dependency, timeouts and deadlines" loading="lazy"></iframe>

## 4. Retries with exponential backoff and jitter

**What**

Repeating a failed call after a delay, on the bet that the fault was transient or intermittent. Retries fix those, not permanent faults.

**Where**

- In the caller, at **one layer only** for each call path.
- Only around calls that are safe to repeat (section 5).

**How**

- Retry transient failures only: timeouts, connection errors, 502/503/504, 429 after waiting. Never 400-class errors.
- Wait longer after each attempt; add randomness so thousands of clients do not retry at the same instant.
- Cap attempts.
- Add a **retry budget** so the total extra load stays bounded.

```txt
delay = random(0, min(max_delay, base_delay * 2^attempt))
```

<iframe class="viz" src="/notes/viz/timeouts-retries-circuit-breakers-and-bulkheads/retry-backoff-steps.html" title="Retries with exponential backoff and jitter" loading="lazy"></iframe>

**Two caps on retries** (Google SRE book)

| Retry policy | Load on the dependency during a full outage |
| --- | --- |
| Retry until it works | Grows until something stops it |
| At most three attempts per request | 3× normal |
| Three attempts plus a **retry budget** of 10% of recent requests per client | About 1.1× normal |

The per-request cap still lets every request retry; the budget bounds the total and does most of the work.

**Client-side adaptive throttling** (same book)

- Each client counts its requests and the backend's accepts over the last two minutes.
- Once requests exceed **2× accepts**, the client rejects some new requests locally before sending them.
- Why 2× and not 1×: at 1× it would barely probe the backend and be slow to notice recovery; at 2× it spends a little backend capacity on purpose to keep learning whether the backend is healthy.
- Building Microservices: set timeouts, retry a limited number of times, and make retried calls idempotent.

**When**

- Use for brief faults: a dropped connection, a 503 during a deploy or failover, a momentary overload.
- Do not use for permanent faults or client errors (400, 403): repeating them never helps.
- Do not use for non-idempotent writes unless they carry an idempotency key.
- Do not use when the dependency is already overloaded and you have no retry budget: every retry adds load.

**Why**

- Retrying is the cheapest way to hide a transient fault from the user: it spends a little extra time instead of extra hardware.
- It is also the easiest pattern to get dangerously wrong, because attempts multiply across layers rather than add.

:::tip
**One layer owns the retries for a call path** (here only pricing retries its safe reads to promotions).
:::

**Example scenario**

:::caution[Retry amplification]
Attempts **multiply** across layers, they do not add. In the course incident five layers each made up to three attempts: 1 checkout, then 3, 9, 27, 81, and 243 queries on the promotions database (3⁵). Each team's choice was sensible; nobody designed the total.
:::

<iframe class="viz" src="/notes/viz/timeouts-retries-circuit-breakers-and-bulkheads/retry-amplification-steps.html" title="Retries multiply across layers" loading="lazy"></iframe>

## 5. Idempotency makes retries safe

**What**

An operation is idempotent if doing it twice has the same effect as doing it once. Reads, full replacements, and deletes are naturally idempotent; creates and side-effecting operations (charging a card) are not.

**Where**

- On the server side of any write that a client or queue might repeat: payments, order creation, anything with a side effect.
- The client generates the key; the server stores it.

**How**

- The client attaches an **idempotency key**, generated **once per logical operation** (not per attempt). The server stores a **key → result** mapping and returns the stored result for any repeat of that key.
- The key must be **stable across retries** of the same operation and only reissued once the prior operation has a **terminal outcome**, never on a timeout, which is indeterminate.

**When**

Whenever a non-idempotent operation might be repeated. That is every retry, and especially after a timeout, when the client cannot know whether the work happened.

**Why**

:::note
A timeout tells the client nothing about whether the work happened. Without a stable key, the only options are to risk losing a payment (don't retry) or risk charging twice (retry blindly).
:::

**Example scenario**

The client sends `POST /payments` with key `abc123`. The payment service checks its key store, sees nothing, charges the card and stores `abc123` with the result. The response is lost and the client times out. It retries with the same key; the service finds `abc123` and returns the original result. The card was charged once.

<iframe class="viz" src="/notes/viz/delivery-guarantees-idempotency-and-the-outbox/idempotency-steps.html" title="Retries with and without an idempotency key, step by step" loading="lazy"></iframe>

### Tracking outcome with a status field

The collection carries a **status field** that drives both key lifecycle and what operators can do. It separates "failed" from "unknown," which demand opposite actions:

| Status | Meaning | Key handling | Operator can… |
| --- | --- | --- | --- |
| `pending` | Attempt(s) in flight, within retry window | Reuse existing key | Wait |
| `succeeded` | PSP confirmed settled | Retire key (keep in audit) | Nothing, done |
| `failed` | PSP returned a **terminal** failure (e.g., insufficient funds) | Retire key (keep in audit) | Re-collect next cycle with a **new** key |
| `in_doubt` | Retry window closed, outcome **unknown** (timeout, no terminal response) | **Keep key** for reconciliation | **Reconcile / escalate, not re-collect** |
| `reconciled_failed` | Reconciliation confirmed no charge exists | Retire key | Re-collect with a **new** key |

Transitions:

```txt
pending ──► succeeded
        └─► failed                    (terminal → new key OK next cycle)
        └─► in_doubt                  (window closed, unknown → KEEP key)
              ├─► succeeded           (reconciliation found the charge)
              └─► reconciled_failed   (reconciliation confirmed none → new key OK)
```

**Key principle:** retry-window expiry only moves `pending → in_doubt`; it never authorises a new key on its own. A new key is gated on a **terminal** status.

More patterns on [Delivery Guarantees, Idempotency and the Outbox](/notes/system-design/messaging/delivery-guarantees-idempotency-and-the-outbox/).

## 6. Cascading failures and the thundering herd

> One component slows, callers pile up waiting and retrying, run out of threads, and the failure spreads upward.

**What**

A failure that spreads: each caller that waits on the sick component becomes sick itself, and its own callers follow.

**Why it matters**

This is the problem the four patterns exist to stop, and each cuts a different link in the chain:

- Timeouts end the waiting.
- Bulkheads stop threads running out.
- A retry budget stops the extra load.
- Breakers stop callers hammering a failing dependency.

<iframe class="viz" src="/notes/viz/timeouts-retries-circuit-breakers-and-bulkheads/cascade-steps.html" title="A cascading failure and the thundering herd" loading="lazy"></iframe>

**Example scenario**

The promotions incident in section 3 is a cascade: promotions slows, pricing's threads fill, checkout's threads fill, and every checkout fails.

:::caution[Thundering herd on recovery]
A database comes back and every waiting client hits it at once, knocking it over again. Ramp traffic back gradually; jittered retries; request coalescing.
:::

## 7. Circuit breakers

**What**

A switch around calls to a dependency. After enough failures it trips, and calls fail immediately instead of waiting on a dependency that is probably still down.

**Why**

- Fail fast instead of hanging; the caller's threads stay free for other work.
- The dependency gets breathing room, and recovery is tested with a trickle of trial calls rather than a flood.
- The caller can serve a **fallback**.

**How**

<iframe class="viz" src="/notes/viz/timeouts-retries-circuit-breakers-and-bulkheads/circuit-breaker-steps.html" title="Circuit breaker: closed, open and half-open" loading="lazy"></iframe>

- **Closed:** calls pass; failures (errors or timeouts) are counted.
- **Open:** calls fail immediately without touching the dependency.
- **Half-open:** after a cool-down, a few trial calls decide whether to close or stay open.
- Example thresholds: open when half the calls in 10 s fail (timeouts count as failures); half-open after 30 s.
- **A breaker without a fallback is worth little:** it just gives the user a faster error. The fallback must not call the dependency that failed (see [Failure Modes and Resilience](/notes/system-design/reliability/failure-modes-and-resilience/), chaos engineering).
  - A circuit breaker without a fallback merely delivers a fast error to the user rather than maintaining service functionality.
  - A fallback provides a degraded response.

**Where**

- Around third-party APIs, database and cache clients, and service-to-service calls.
- In the caller, with a fallback the caller can serve when the breaker is open.

**When**

- A dependency can be down for minutes, not just a blip, and you have something sensible to serve instead (cached data, a default, a reduced feature).
- Callers would otherwise keep hanging on it, or keep hammering it while it tries to recover.
- Building Microservices: for asynchronous work, an open breaker can mean queueing work for later instead of failing.
- Not a fix for a brief blip: that is what retries are for. And not a replacement for timeouts, which the breaker needs to count slow calls as failures.

:::note
**A breaker buys resources, not correctness.** The customer with a discount code still does not get the discount. What the breaker buys is a faster answer and threads kept free for every other order. The dependency's quiet period to recover is secondary.
:::

**Example scenario**

Pricing calls promotions. Promotions starts failing, and once half the calls in 10 s fail the breaker opens. Pricing now returns the full price at once, with no call to promotions, so checkout carries on. After 30 s the breaker goes half-open and lets a few trial calls through; if they succeed it closes, and if not it stays open.

## 8. Bulkheads

**What**

Separate resources per dependency, like watertight compartments in a ship. A failure or slowdown in one dependency is contained and cannot drain the resources the others need.

**Where**

- In the calling service, at the boundary to each downstream dependency, as a separate connection pool or thread pool per downstream service.
- At the deployment level, as separate service instances for critical and non-critical traffic (checkout vs recommendations).

**How**

- Give each dependency its own capped pool. A call over its limit fails at once, and the fallback answers.
- Make the limits sum to less than the pool.
- Pair every bulkhead with timeouts. A bulkhead without timeouts fills with stuck calls and stays full.

**When**

- A service calls several downstream dependencies of different importance, and a slow, non-critical one could starve a critical one.

**Why**

- Timeouts and circuit breakers help you free up resources, but bulkheads stop them being exhausted in the first place. *Building Microservices* calls bulkheads the most important of these patterns.
- Without them, one hanging dependency can take every thread, and the failure spreads to work that never touched it.

> **Catch:** limits must sum to less than the pool (15 + 25 = 40 of 60). If they summed to 60, every thread would be busy when all dependencies are busy, leaving nothing for health checks or work that calls no dependency. The load balancer would mark the server dead and the failure would spread anyway. The spare threads are the headroom that makes the limits mean something.

**Example scenario**

Each pricing instance has 60 worker threads. Promotions calls may use at most 15 and tax-service calls at most 25. A promotions call over its limit fails at once and the fallback answers. When promotions slows, the other 45 threads keep pricing orders, with no extra code.

<iframe class="viz" src="/notes/viz/timeouts-retries-circuit-breakers-and-bulkheads/bulkhead-steps.html" title="Bulkheads: capped pools per dependency" loading="lazy"></iframe>

## 8b. The order to add them

<iframe class="viz" src="/notes/viz/timeouts-retries-circuit-breakers-and-bulkheads/adding-order-diagram.html" title="The order to add the four patterns: timeouts, bulkheads, retries with a budget, circuit breakers" loading="lazy"></iframe>

1. **Timeouts:** nothing else works without a bounded wait.
2. **Bulkheads:** need timeouts, or they fill with stuck calls.
3. **Retries with a budget:** without a budget a retry turns an overload into a larger overload.
4. **Circuit breakers:** improve a path that is already safe; they do not replace the first three.

:::tip[Model answer on one call path]
"Pricing calls promotions with a 200 ms timeout. Only pricing retries, with at most three attempts, and retries stay under 10% of requests. Promotions calls get at most 15 of pricing's 60 threads. A breaker opens when half the calls fail, and checkout continues at full price. The gateway passes a 2 s deadline down."
:::

## 9. Related protections

- **Rate limiting:** reject excess traffic at the edge with 429 (see [Rate Limiting](/notes/system-design/networking-and-apis/rate-limiting/)). Use it when a client sends more than its share, even while the system is healthy.
- **Load shedding:** when saturated, drop low-priority work so critical work still succeeds (shed by queue depth or latency). Use it when the system itself is overloaded.
- **Backpressure:** bounded queues that push back on producers instead of growing forever. Use it when producers can outpace consumers.
- **Graceful degradation:** decide in advance what the product does without each dependency (show the feed without recommendations; checkout without personalised offers). This is what the breaker's fallback serves.

## 10. Answering "what happens when this service goes down?"

1. **Detect:** timeouts and health checks.
2. **Contain:** circuit breaker opens; bulkheads keep other paths alive; callers fail fast.
3. **Degrade:** serve a fallback or reduced feature.
4. **Recover:** retries with backoff and jitter, half-open probing, traffic ramped back.
5. **Stay correct:** idempotency keys so retried writes do not duplicate.

:::tip[Say it in the interview]
- "Writes carry an idempotency key, so the client can retry with exponential backoff and jitter without risking a double charge."
- "I would wrap the payment provider call in a circuit breaker so if it degrades we fail fast and do not exhaust our own threads."
:::

:::danger[Common mistakes]
- No timeout on a downstream call.
- Retrying without backoff.
- Retrying non-idempotent writes.
- Only describing the happy path.
:::

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · How should you choose a timeout value?</strong></summary>

**Answer:** From observed latency, a little above the dependency's p99, and within the caller's own deadline.

</details>

<details><summary><strong>02 · Which errors should be retried, and which not?</strong></summary>

**Answer:** Retry transient ones: timeouts, connection errors, 502, 503, 504, and 429 after the indicated delay. Do not retry 4xx client errors like 400 or 403.

</details>

<details><summary><strong>03 · Why add jitter to exponential backoff?</strong></summary>

**Answer:** Clients that failed together would otherwise retry at the same moments, hitting the recovering service in synchronised waves (thundering herd).

</details>

<details><summary><strong>04 · Three layers each retry three times. What happens when the bottom service fails, and what do you do?</strong></summary>

**Answer:** One user request becomes up to 27 calls to the failing service, making things worse. Retry at only one layer, or use retry budgets.

</details>

<details><summary><strong>05 · Describe the three states of a circuit breaker.</strong></summary>

**Answer:** Closed: calls pass and failures are counted. Open: calls fail immediately. Half-open: after a cool-down, a few trial calls decide whether to close or reopen.

</details>

<details><summary><strong>06 · What does a bulkhead prevent that a circuit breaker does not?</strong></summary>

**Answer:** It stops one slow dependency using up all threads or connections in the first place, by giving each dependency its own limited pool. A breaker only reacts after failures pile up.

</details>

<details><summary><strong>07 · Describe a cascading failure.</strong></summary>

**Answer:** A dependency slows; callers block and retry, increasing its load; callers run out of threads and start failing; their callers then fail, and so on up the chain.

</details>

<details><summary><strong>08 · What is the thundering herd problem on recovery?</strong></summary>

**Answer:** When a failed service comes back, all waiting clients hit it at once and knock it over again. Ramp traffic gradually and use jittered backoff.

</details>

<details><summary><strong>09 · Load shedding vs rate limiting?</strong></summary>

**Answer:** Rate limiting enforces per-client quotas even when healthy. Load shedding drops low-priority work when the system itself is saturated, so critical work survives.

</details>

<details><summary><strong>10 · The recommendations service is down. What should the product page do?</strong></summary>

**Answer:** Degrade gracefully: the circuit breaker opens, the page renders without recommendations (or with cached or generic ones), and checkout is unaffected.

</details>

<details><summary><strong>11 · Why is a slow dependency more dangerous than a dead one?</strong></summary>

**Answer:** A dead one refuses connections in milliseconds, freeing the caller's thread. A slow one holds a thread or connection in every caller above it for seconds, so callers run out of capacity and fail even for work that never touches it.

</details>

<details><summary><strong>12 · Five layers each make up to three attempts. How many calls can reach the bottom, and what is the fix?</strong></summary>

**Answer:** 3⁵ = 243, because attempts multiply across layers. Let one layer own retries for that path, cap attempts at three, and keep retries under a budget such as 10% of requests.

</details>

<details><summary><strong>13 · What does a retry budget achieve that a per-request cap does not?</strong></summary>

**Answer:** A per-request cap of three still triples load in a full outage because every request retries. A budget limits retries to a share of all requests (e.g. 10%), bounding total load to about 1.1×.

</details>

<details><summary><strong>14 · Why should timeouts shrink as calls go deeper?</strong></summary>

**Answer:** A caller cannot usefully wait longer than its own caller will wait for it. Gateway 2 s, checkout to pricing 800 ms, pricing to promotions 200 ms. Otherwise deep services keep working for users who have already given up.

</details>

<details><summary><strong>15 · "A breaker buys resources, not correctness." Explain.</strong></summary>

**Answer:** When it opens, the user still does not get what the failing dependency provides (the discount). What it gains is a fast answer and threads kept free for other requests. Without a fallback, the user just gets a faster error.

</details>

<details><summary><strong>16 · Why must bulkhead limits sum to less than the thread pool?</strong></summary>

**Answer:** If they sum to the whole pool, every thread is busy when all dependencies are busy, leaving none for health checks or dependency-free work; the server looks dead and the failure spreads. Spare threads are the headroom that makes isolation real.

</details>

<details><summary><strong>17 · In what order should you add the four patterns, and why?</strong></summary>

**Answer:** Timeouts (bound every wait), bulkheads (need timeouts or they fill with stuck calls), retries with a budget (or they amplify overload), then circuit breakers with a fallback (they improve an already safe path).

</details>

<details><summary><strong>18 · How does client-side adaptive throttling work, and why the factor of two?</strong></summary>

**Answer:** Each client tracks requests sent and requests accepted over two minutes; once requests exceed twice the accepts, it rejects some new requests locally. Two rather than one keeps a trickle of probes reaching the backend so the client notices recovery quickly.

</details>

<details><summary><strong>19 · A slow, non-critical dependency is using up the threads that checkout needs. Which pattern fits best, and why not a circuit breaker?</strong></summary>

**Answer:** A bulkhead (with timeouts): it caps how many threads that dependency can ever hold, so checkout keeps its share. A breaker only reacts after failures pile up, by which point the threads may already be gone.

</details>

<details><summary><strong>20 · When should you not retry a failed call?</strong></summary>

**Answer:** For permanent faults and 4xx client errors, for non-idempotent writes that carry no idempotency key, and when the dependency is already overloaded and you have no retry budget, since each retry adds load.

</details>

<details><summary><strong>21 · One service has a brief 503 blip, another is down for twenty minutes. Which pattern for each?</strong></summary>

**Answer:** The blip: a retry with backoff and jitter, because transient faults usually clear on their own. The long outage: a circuit breaker with a fallback, so callers fail fast, stop hammering it, and still serve something useful.

</details>

---

**Sources:** your Networking Essentials (section 4: Designing for failure) and Databases (defensive techniques) notes; your course lesson Timeouts, Retries, Breakers and Bulkheads (including the Google SRE book's retry caps and adaptive throttling); Building Microservices, ch. 12 (resiliency patterns); DDIA ch. 8; van Steen, Distributed Systems, ch. 8.
