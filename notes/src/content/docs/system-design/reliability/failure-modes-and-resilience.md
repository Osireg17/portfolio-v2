---
title: Failure Modes and Resilience
description: Blast radius and the four boundaries (instance, data, deploy, dependency), progressive rollout and config, graceful degradation, load shedding and deadlines, and chaos engineering at startup scale.
sidebar:
  order: 3
---

:::note[Key points]
- Ask **how much a failure takes with it**, not whether it will happen. **Blast radius** is the share of users or requests one failure affects. Making failures smaller is usually cheaper than making them rarer, and it works for failures nobody predicted.
- Four boundaries set the blast radius: **instance** (redundant servers and zones), **data** (cells), **deploy** (progressive rollout with automatic halt) and **dependency** (critical / degradable / optional, plus bulkheads). Most designs have only the first.
- Most big outages start with a **change**, and **configuration** is the change nobody stages. Roll out config and feature flags in stages with an automatic halt, like code.
- At overload something is always dropped. Undecided, everyone gets a slow failure (goodput falls to zero). Designed: **degrade first** (a ladder decided in advance), then **shed by priority**, drop work whose **deadline** has passed, and refuse with **503 + Retry-After** so clients back off with jitter.
- The best overload signal is **queue wait time**; the worst is CPU.
- **Chaos engineering** tests failure-handling code before a real outage does: a written, falsifiable hypothesis, **inject slowness first**, a small blast radius, a stop rule. The most common defect is a **fallback that calls the thing that failed**.
- Interview: answer "what if this fails?" with the boundary and the share of users affected, not just "we have three zones".
:::

Request-path patterns (timeouts, retries with budgets, circuit breakers, bulkheads) are on [Timeouts, Retries, Circuit Breakers and Bulkheads](/notes/system-design/reliability/timeouts-retries-circuit-breakers-and-bulkheads/). Regions and failover are on [Latency, Geography and Multi-Region Design](/notes/system-design/reliability/latency-geography-and-multi-region-design/).

## 1. Blast-radius thinking

:::danger[Incident]
A food delivery app's ordering service runs on 60 servers across three availability zones, sized to survive losing any server or zone.

- Someone changes the payment provider timeout from 2000 ms to 200 ms.
- The value reaches all 60 servers within a minute; almost every payment fails; every order stops for 40 minutes.
- **Redundancy did nothing, because every copy received the same bad change.**
:::

> At scale every component fails. The useful question is **how much does this take with it?** 2% of orders is an incident; 100% is an outage.

- Two ways to reduce harm: make failures **rarer** (each extra nine costs more and only covers failures you thought of) or make each failure **smaller** (usually cheaper, also covers surprises).
- A **boundary** is a line in the design a failure cannot cross.

**The four boundaries**

| Boundary | Stops | How | Delivery app had it? |
| --- | --- | --- | --- |
| Instance | A machine or zone failing | Several copies across zones | Yes |
| Data | A bad record or overloaded database reaching everyone | **Cells**: separate full copies of the service, each with its own servers and database, each serving a fixed share of customers | No |
| Deploy | A bad code or config change reaching everyone | **Progressive rollout** with automatic halt | No |
| Dependency | A failing or slow dependency taking requests or servers down | Dependency classes, fallbacks, bulkheads | No |

:::caution
Instance redundancy only covers failures that hit one machine at a time. A bad record, a bad change or a slow dependency reaches **every copy at once**.
:::

**Data boundary: cells**

<iframe class="viz" src="/notes/viz/failure-modes-and-resilience/cells-steps.html" title="Cells: limiting the blast radius of a bad database" loading="lazy"></iframe>

- Cities split into four cells. Cell 3's database runs out of disk: about a quarter of orders fail; the other three cells share nothing and never notice.
- Costs: a fleet per cell; the router is shared by every cell, so it must stay extremely simple, and a bad router change reaches every cell.
- Cells pay off for large fleets, or when one customer group must be protected from another's failure. A small system may need only staged rollouts and dependency classes.

**Deploy boundary: progressive rollout**

> Most large outages begin with a change, not broken hardware, and redundancy cannot help because every copy runs the same change. Deploying to every zone at once undoes zone redundancy.

1. One server for ten minutes.
2. One cell (about a quarter of orders) for an hour.
3. The remaining cells one at a time, each waiting until the previous looks healthy.

:::note
At every stage the rollout watches the error rate and **halts and reverses automatically** if it rises. Without the automatic halt, a slow rollout only delays the outage.
:::

Details of canaries and flags: see [Deployments and Zero-Downtime Migrations](/notes/system-design/operations/deployments-and-zero-downtime-migrations/).

**The change nobody stages: configuration**

- Config systems are built to push a new value to every server in seconds. Code goes through review, tests and staged rollout; a config value often skips all three. Published outage reports often find config changes the most common cause of failures that hit everything at once.

:::tip
Stage configuration and **feature flags** like code, by percentage, with the same automatic halt.
:::

- Same bad timeout, staged: it reaches one server (about 2% of orders) for a few minutes, the halt reverses it, and stage 2 never happens.

<iframe class="viz" src="/notes/viz/failure-modes-and-resilience/rollout-halt-steps.html" title="Progressive rollout with an automatic halt" loading="lazy"></iframe>

**Dependency boundary: classify every dependency in advance**

| Class | Meaning | When it fails | Delivery app |
| --- | --- | --- | --- |
| Critical | The request means nothing without it | Fail fast with a clear error | Payment |
| Degradable | Worse without it, still useful | Short timeout, then a defined fallback | Delivery time estimate, falls back to the city's typical time |
| Optional | No user would notice during the request | Must run **asynchronously**, outside the request | Order analytics, via a queue |

:::caution
Many outages come from something "optional" sitting synchronously in the request path: if checkout waits for analytics and analytics hangs, analytics became **critical by accident**.
:::

- A fallback must not depend on what failed (the city's typical time must not come from the estimate service).
- **Bulkheads** protect the server: 100 threads split as payment 40, estimate 25, menu 15, leaving **20 free**. If payment slows it fills only its 40. Limits must sum to less than the pool so health checks still get threads.

<iframe class="viz" src="/notes/viz/failure-modes-and-resilience/dependency-classes-steps.html" title="Critical, degradable and optional dependencies" loading="lazy"></iframe>

## 2. Graceful degradation and load shedding

**Scenario:** a big game ends at 10 p.m. in heavy rain. 2,500 ride requests per second arrive; servers can finish about 2,000.

**What happens when nobody decides**

An unbounded queue grows by 500 a second. After 20 s there are 10,000 waiting and a new request waits 5 s, so the app times out at 5 s. Servers then finish requests for users who have already left, and goodput falls to nearly zero.

:::note
**Goodput:** the rate of requests that finish while someone is still waiting. Undecided overload drives it to almost zero. **A system that does not choose what to drop drops everything, slowly.**
:::

- Designed outcome: refuse about 600/s immediately with a clear message (about one in four, more than the 500/s excess, because a server held at 100% builds long waits), and serve the other 1,900/s normally in a fraction of a second.

<iframe class="viz" src="/notes/viz/failure-modes-and-resilience/overload-goodput-steps.html" title="Overload: an unbounded queue versus shedding" loading="lazy"></iframe>

**Knowing you are overloaded**

| Signal | Measures | Quality |
| --- | --- | --- |
| Queue wait time (or depth) | How long requests wait before work starts | **Best**: a growing line is what overload is; wait time already reflects request cost |
| Concurrency | Requests in progress | Good: rises with faster arrivals or slower requests |
| Request rate | Arrivals per second | Weak: the safe rate falls when requests get more expensive |
| CPU | Processor busyness | **Worst**: averaged over seconds so it reacts late; misses servers waiting on slow downstream calls with idle CPUs |

**Graceful degradation: do less per request**

A **degradation ladder**, decided in advance, triggered by queue wait:

| Level | Trigger (queue wait) | Action |
| --- | --- | --- |
| 0 | Normal | Full service |
| 1 | Rising | Turn off suggested destinations and the promotions banner |
| 2 | Higher | Slow the nearby-cars map refresh from 2 s (server tells the app the interval) |
| 3 | High | Shed sheddable requests |
| 4 | Severe | Shed normal requests; keep only critical |

:::tip[Four rules]
1. Decide the steps before the incident (nobody agrees quickly mid-outage).
2. Trigger from the signal automatically (lines grow in seconds, people react in minutes).
3. Keep the switches on the **servers** (flags, server-sent refresh intervals), not in app settings that reach phones slowly.
4. **Run the reduced path regularly**, because unused paths rot.
:::

**Load shedding: choose who is refused**

| Priority | Ride app requests |
| --- | --- |
| Critical | Request a ride; updates for trips in progress |
| Normal | Open the app; load the nearby-cars map |
| Sheddable | Ride history, receipts, prefetches |

- Shedding the ~600/s of sheddable traffic brings load to 1,900/s without refusing a single ride request.
- **Shed early and cheaply**: at the load balancer or as the server's first check. A refusal that reads the database first adds load.
- Product owners decide what is sheddable, before the incident.
- Shedding sorts *requests*; dependency classes sort *dependencies*.

<iframe class="viz" src="/notes/viz/failure-modes-and-resilience/degradation-ladder-steps.html" title="A degradation ladder triggered by queue wait" loading="lazy"></iframe>

**Deadlines: drop work nobody wants**

- Pass the **remaining duration**, not a clock time, so it does not depend on machines' clocks agreeing.
- In an overload much in-progress work belongs to callers who have already timed out. Checking the deadline before starting work and before each downstream call reclaims that capacity.
- Example: ride request A has a 5 s deadline, the gateway passes 4.9 s, dispatch passes 4.6 s, and it is answered in time. Request B waits 5.2 s in dispatch's queue, so its remaining time is below zero and dispatch fails it immediately, with no work and no calls.

<iframe class="viz" src="/notes/viz/failure-modes-and-resilience/deadline-propagation-steps.html" title="Passing the remaining time so abandoned work is dropped" loading="lazy"></iframe>

**Refusing in a way that helps**

:::caution
A shed request must look different from a failure. If 600 refused requests are retried immediately, arrivals jump to 3,100/s, so 1,200 must be refused, which come back too: **shedding creates the load it was meant to remove**.
:::

- Return **503 Service Unavailable** (or 429) with **Retry-After**. Clients wait at least that long, add jitter so they do not return in the same second, and the refusal itself must be fast.
- "Why not just add servers?" New servers take minutes; the line grows in seconds. Shedding protects the system until autoscaling catches up.

Related: rate limiting and quotas ([Rate Limiting](/notes/system-design/networking-and-apis/rate-limiting/)), backpressure with bounded queues ([Message Queues, Pub/Sub and Event Logs](/notes/system-design/messaging/message-queues-pubsub-and-event-logs/)).

## 3. Chaos engineering at startup scale

> A 14-engineer grocery startup's checkout passes the checklist (timeouts, breaker, fallbacks) except one line: **tested against a real failure: no**. Failure-handling code only runs when something fails, so its bugs hide until then.

- **Chaos engineering:** causing failures on purpose, in a controlled way, to learn how a system behaves. **Fault injection:** causing one specific fault (delay, refused connection).
- It fits small teams: one engineer, one experiment every two weeks, about two hours, with a proxy or a feature flag that adds delay.

**An experiment, not a break: the written hypothesis**

| Part | Checkout example |
| --- | --- |
| The fault | Recommendation service responses delayed 30 s |
| Expected behaviour | 1 s timeout fires; checkout shows a fixed bestseller list |
| Checkable steady-state numbers | Checkout success above 99.5%; p99 under 1.5 s; bestseller list shown |
| What would prove it wrong | Success below 99.5%, p99 above 1.5 s, or no list |

:::note
Without a prediction that can be proved wrong, whatever happens gets read as expected: a demonstration, not a test.
:::

**Inject slowness first**

- A refused connection fails in milliseconds and frees the thread; most systems already cope.
- A 30 s delay with no working timeout: at 40 requests/s, all 200 worker threads are busy within 5 s (40 × 5 = 200), and payment confirmations stop even though they never call recommendations.
- Few teams test slow dependencies, so slowness finds the defects unavailability does not.

**Running it**

1. Choose the target (a degradable dependency first) and write the hypothesis.
2. Limit the blast radius: staging first, then 1% of production checkouts at a quiet hour.
3. Set a **stop rule**: stop if success in the experiment group falls below 99% for two minutes; a named engineer watches and can revert with one command.
4. Inject: a proxy between checkout and recommendations holds responses for 30 s for the chosen 1%.
5. Compare against the prediction, measuring **only the experiment group** (the other 99% would hide the effect).

| Measure | Predicted | Measured |
| --- | --- | --- |
| Checkout success | Above 99.5% | 99.7% |
| p99 latency | Under 1.5 s | **2.4 s** |
| Bestseller list shown | Yes | **No, empty space** |

:::danger[The fallback that was never run]
Both misses had one cause: the fallback fetched the bestseller list from the recommendation service, the same service that had failed. 0.4 s normal work + 1 s timeout + 1 s fallback timeout = 2.4 s and an empty slot.

Fix: keep the list in checkout's own memory, refreshed daily. On rerun all predictions held. The two wrong predictions made the experiment a success.
:::

:::tip
**List everything a fallback calls; if it includes the failed dependency, it is not a fallback.**
:::

<iframe class="viz" src="/notes/viz/failure-modes-and-resilience/chaos-experiment-steps.html" title="A chaos experiment with a written hypothesis" loading="lazy"></iframe>

**A programme without a team**

1. Slowness in each degradable dependency (staging, then small production share).
2. Slowness in a critical dependency (payment) with a smaller blast radius.
3. Errors and refused connections (usually confirm what is known).
4. A lost server or zone, once the smaller experiments pass.

Rules: run only while the **error budget** has room (see [Logging, Monitoring and Tracing](/notes/system-design/operations/logging-monitoring-and-tracing/)); give every experiment an **automatic end time**. A chaos experiment tests one small assumption often; a **game day** rehearses a big recovery plan (such as a full regional evacuation) occasionally.

## 4. Where it shows up in interviews

Usually in the failure and cost stretch near the end (minutes 38 to 42 of 45).

:::tip[Say it in the interview]
- **"What if this fails?"** "Every service runs in three zones, so a machine or zone is covered. Code and configuration both roll out to one server, then one cell, with an automatic halt on errors. Orders are split into four cells, so one bad database reaches a quarter of orders. Payment fails fast, the time estimate falls back to a city average, and analytics goes through a queue."
- **"What happens at twice your peak?"** "I won't let requests pile up in an unbounded queue. I watch queue wait time, not CPU. As it grows we turn off suggestions and slow the map refresh, then shed by priority (history and prefetches first, ride requests last). Every call carries its remaining time so services drop work whose caller has gone. Shed requests get a 503 with Retry-After."
- **"How do you know your fallbacks work?"** "One chaos experiment: 30 s of delay on the recommendation service for 1% of checkouts at a quiet hour, predicting success above 99.5%, p99 under 1.5 s and the fallback list shown, with a stop rule at 99%. Slowness first, because it holds threads."
:::

- Follow-ups: "How could one change take everything down?" (config). "Do you need cells at this size?" (judgment: only for large fleets or isolation needs). "Why not add servers?" (minutes vs seconds). "Who decides what is sheddable?" (product, beforehand). "What if the experiment hurts users?" (staging, 1%, stop rule, error budget). "No reliability team?" (one engineer, two hours, every two weeks).

:::danger[Common mistakes]
- Redundancy as the whole answer.
- Pushing config everywhere at once.
- Optional calls in the request path.
- Bulkhead limits summing to the pool.
- Unbounded queues.
- Measuring overload with CPU.
- Generic errors that trigger instant retries.
- Injecting faults without a written prediction.
- Testing only "down", never "slow".
- Trusting a fallback that has never run.
:::

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · What is blast radius, and why ask about it instead of "will this fail?"</strong></summary>

**Answer:** The share of users or requests one failure affects. At scale everything fails, and some failures are unpredictable. Making each failure smaller is usually cheaper than making failures rarer, and it also covers failures nobody predicted.

</details>

<details><summary><strong>02 · Name the four boundaries and the failure each stops.</strong></summary>

**Answer:** Instance (machine or zone failure: redundancy across zones), data (bad record or overloaded database: cells), deploy (bad code or config: progressive rollout with automatic halt), dependency (failing or slow dependency: classes, fallbacks, bulkheads).

</details>

<details><summary><strong>03 · 60 servers in three zones, yet one change stopped every order. Why didn't redundancy help?</strong></summary>

**Answer:** The bad timeout was configuration pushed to all 60 servers within a minute. Redundancy protects against independent failures; a change reaches every copy at once.

</details>

<details><summary><strong>04 · What is a cell, and what is its weak point?</strong></summary>

**Answer:** A complete, separate copy of the service with its own servers and database, serving a fixed share of customers, so one cell's failure reaches only its share. The shared routing layer in front of all cells must stay very simple, because a bad change there reaches every cell.

</details>

<details><summary><strong>05 · What makes a progressive rollout an actual boundary?</strong></summary>

**Answer:** The automatic halt and reversal when the error rate rises at a stage. Without it, a slow rollout only delays the outage, because the bad change still reaches every server.

</details>

<details><summary><strong>06 · Why is configuration especially dangerous, and what do you do about it?</strong></summary>

**Answer:** Config systems push values everywhere in seconds and config often skips review, tests and staging. Roll out config and feature flags progressively by percentage with the same automatic halt as code.

</details>

<details><summary><strong>07 · Define critical, degradable and optional dependencies, and how each should behave on failure.</strong></summary>

**Answer:** Critical: the request is meaningless without it; fail fast. Degradable: worse without it but useful; short timeout then a fallback. Optional: nobody notices during the request; run it asynchronously, outside the request path.

</details>

<details><summary><strong>08 · How can an "optional" dependency cause an outage?</strong></summary>

**Answer:** If it sits synchronously in the request path (checkout waits for analytics), its hang blocks every request, making it critical by accident. Move it to a queue.

</details>

<details><summary><strong>09 · Under overload with an unbounded queue, why does goodput fall to nearly zero?</strong></summary>

**Answer:** The queue grows by the excess every second until waits exceed the client timeout. Servers stay busy finishing requests whose users have already left, so almost nothing finishes in time.

</details>

<details><summary><strong>10 · Rank the overload signals and explain the best and worst.</strong></summary>

**Answer:** Queue wait time, then concurrency, then request rate, then CPU. Queue wait directly measures arrivals outrunning service and reflects request cost. CPU is averaged so it reacts late, and misses servers idle-waiting on slow dependencies.

</details>

<details><summary><strong>11 · What is a degradation ladder, and give its four rules.</strong></summary>

**Answer:** Pre-decided steps that reduce work per request as overload grows, before shedding requests. Decide steps in advance, trigger them automatically from the signal, keep switches on the servers, and exercise the reduced paths regularly.

</details>

<details><summary><strong>12 · How do you choose which requests to shed, and where should shedding happen?</strong></summary>

**Answer:** Label requests critical, normal or sheddable (decided by the product owner beforehand) and shed sheddable first. Shed as early and cheaply as possible, at the load balancer or as the server's first check, before touching the database.

</details>

<details><summary><strong>13 · How does deadline propagation reclaim capacity, and why pass durations rather than timestamps?</strong></summary>

**Answer:** Each call carries its remaining time; a service whose remaining time is gone fails immediately without doing work or calling others, so capacity is not spent on abandoned requests. Durations avoid depending on clocks agreeing across machines.

</details>

<details><summary><strong>14 · Why must a shed request look different from a failure?</strong></summary>

**Answer:** Clients retry generic failures immediately, so shed requests return at once and the load grows (600 refused becomes 3,100 arrivals). Return 503 or 429 with Retry-After; clients wait at least that long plus jitter.

</details>

<details><summary><strong>15 · "Why not just add servers?"</strong></summary>

**Answer:** New servers take minutes to start; a queue grows in seconds. Shedding and degradation protect the system until autoscaling catches up.

</details>

<details><summary><strong>16 · What turns breaking something into a chaos experiment?</strong></summary>

**Answer:** A written hypothesis before injecting: the fault, the expected behaviour, checkable steady-state numbers, and what result would prove it wrong. Plus a limited blast radius and a stop rule.

</details>

<details><summary><strong>17 · Why inject slowness before unavailability?</strong></summary>

**Answer:** A refused connection frees the thread in milliseconds and most systems cope. A slow dependency without a working timeout holds threads: at 40 requests/s with 30 s delays, 200 threads fill in 5 seconds and unrelated work stops. Few teams test it, so it finds more defects.

</details>

<details><summary><strong>18 · The checkout experiment measured p99 2.4 s and an empty recommendations slot. What was wrong?</strong></summary>

**Answer:** The fallback fetched the bestseller list from the same recommendation service that had failed, so it timed out too: 0.4 s + 1 s + 1 s. Fix: keep the fallback data inside checkout. List everything a fallback calls.

</details>

<details><summary><strong>19 · What safety rules keep a chaos programme from hurting users?</strong></summary>

**Answer:** Staging first, then a small production share (1%) at a quiet hour; a stop rule with a named engineer who can revert in one command; run only while the error budget has room; an automatic end time for every experiment; measure only the experiment group.

</details>

<details><summary><strong>20 · Chaos experiment vs game day?</strong></summary>

**Answer:** A chaos experiment tests one small assumption, often, with modest tools. A game day rehearses a large recovery plan, such as a full regional evacuation, occasionally.

</details>

---

**Sources:** your course lessons Blast-Radius Thinking, Graceful Degradation and Load Shedding, Timeouts Retries Breakers and Bulkheads, and Chaos Engineering at Startup Scale.
