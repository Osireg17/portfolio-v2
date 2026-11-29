---
title: Rate Limiting
description: Token bucket, leaky bucket and window algorithms, where to enforce limits, and how to keep them correct across a distributed system.
sidebar:
  order: 7
---

:::note[Key points]
- A rate limiter caps how many requests a client can make in a time window, returning **429 Too Many Requests** (with `Retry-After`) when exceeded.
- Rate limiting (a quota, even when healthy) is different from **load shedding** (rejecting when saturated) and **load levelling** (queueing work).
- Enforce it server-side, usually at the API gateway, keyed by user or API key plus route, not just IP.
- Algorithms: **token bucket** (allows bursts; most common), **leaky bucket** (smooth output), **fixed window** (simple; edge bursts), **sliding window log** (exact; memory-heavy), **sliding window counter** (good approximation).
- In a distributed system, the check-and-consume must be **atomic** in a shared store (Redis Lua script). Decide **fail open or fail closed** per endpoint.
:::

## 1. Why rate limit?

- Protect resources from overload caused by bugs, loops or abuse (including some DDoS, though rejected traffic still costs network and gateway resources).
- Enforce quotas and fairness so no client monopolises a shared service.
- Control cost (paid third-party APIs, compute).

<iframe class="viz" src="/notes/viz/rate-limiting/why-rate-limit.html" title="Client limit counter" loading="lazy"></iframe>

*Interactive: A client has a limit of 3 requests. Each accepted request lowers "limit remaining" (3, then 2, then 1); once it is used up, the next request is rejected because the limit is exceeded.*

**Three kinds of overload protection**

| Kind | What it does | Applies when |
| --- | --- | --- |
| Rate limiting | A usage quota (100 requests/min per key) | Always, even when healthy |
| Load shedding | Reject using live signals (queue depth, latency) | System is saturated |
| Load levelling | Buffer async work in a bounded queue, process at a sustainable rate | Bursty async work |

**Throttling types**

- **Hard:** strict limit.
- **Soft:** allow a small buffer (e.g. 5% over).
- **Elastic:** raise the limit when there is spare capacity.

## 2. Requirements

- Functional: limit requests per client per window; configurable limits (per user, IP, API key, route); clear response when throttled.
- Non-functional: low latency (every request passes through), high availability, scalability, accuracy appropriate to the use.

## 3. Where to put it

- **Client-side:** easy but untrustworthy; clients can be modified. Useful only as politeness.
- **Server-side / middleware / API gateway:** the authoritative place.

:::tip[Default]
Put the rate limiter in the API gateway.
:::

<iframe class="viz" src="/notes/viz/rate-limiting/placement.html?mode=server" title="Rate limiter inside the API servers" loading="lazy"></iframe>

*Interactive: Server-side placement: clients send requests to the API servers, and the rate limiter is part of the servers themselves.*

<iframe class="viz" src="/notes/viz/rate-limiting/placement.html?mode=middleware" title="Rate limiter as middleware" loading="lazy"></iframe>

*Interactive: Middleware placement: a separate rate limiter sits between the client and the API servers and forwards only the allowed requests.*

## 4. Algorithms

### Token bucket

<iframe class="viz" src="/notes/viz/rate-limiting/token-bucket-steps.html" title="Token bucket simulator" loading="lazy"></iframe>

*Interactive: A bucket of tokens refills at a fixed rate. Each request needs a token: if one is available it is consumed and the request is accepted, otherwise the request is dropped.*

- A bucket of capacity C refills at rate R; each request takes a token; empty bucket means reject.
- `tokens = min(capacity, tokens + refill_rate × elapsed)`
- <mark>Capacity sets the burst; refill rate sets the sustained rate.</mark>
- Example: capacity 20, refill 100/60 ≈ 1.67 tokens/s gives 100 requests/min sustained with bursts of 20.

#### Pros

- **Handles bursts naturally:** allows short spikes in traffic up to the bucket's capacity, preventing legitimate temporary overload from being rejected.
- **Smooth throttling:** adapts to actual request rates rather than resetting abruptly at arbitrary intervals, avoiding the "all-or-nothing" cliff of fixed windows.
- **Flexibility:** supports variable costs (e.g. different token costs for different endpoints) and is easy to implement distributedly using stores like Redis.

#### Cons

- **Requires careful tuning:** balancing bucket size (capacity) and refill rate is critical; misconfiguration can either block legitimate users or fail to prevent abuse.
- **Potential for overload:** a client can consume all saved tokens instantly, potentially sending a burst of requests that overwhelms downstream services despite the limiter allowing them.
- **Complexity in distribution:** implementing correctly in a distributed environment requires handling race conditions (e.g. via atomic Lua scripts) to ensure consistency.
- **Approximate precision:** it does not guarantee a perfectly smooth or exact rate of requests, which may be insufficient for strict security limits or billing quotas requiring exact counts.

### Leaky bucket

<iframe class="viz" src="/notes/viz/rate-limiting/leaky-bucket-steps.html" title="Leaky bucket simulator" loading="lazy"></iframe>

*Interactive: Incoming requests join a bounded queue (the bucket). If the bucket is full the request is dropped; otherwise it waits and is processed at a constant rate.*

- Requests join a bounded queue processed at a fixed rate; overflow is dropped.

#### Pros

- **Predictable output:** guarantees a smooth, constant processing rate regardless of input burstiness, preventing backend overload.
- **Simplicity:** conceptually straightforward and memory efficient, using only a fixed-size queue or counter.
- **Fairness:** processes requests in First-In-First-Out (FIFO) order, ensuring equitable access without complex prioritisation logic.
- **No boundary exploits:** unlike fixed-window algorithms, it does not suffer from boundary issues where users can double their rate by timing requests across window resets.

#### Cons

- **No burst tolerance:** rejects or queues even legitimate, short-lived bursts that the backend could otherwise absorb, leading to potential request drops.
- **Increased latency:** requests may experience significant delays while waiting in the queue during traffic spikes.
- **Underutilisation:** continues processing at the fixed rate even during low traffic, potentially wasting available server bandwidth or resources.
- **Starvation risk:** a sudden influx of requests can fill the bucket, causing new requests to be rejected or delaying older ones excessively.

### Fixed window counter

<iframe class="viz" src="/notes/viz/rate-limiting/fixed-window-steps.html" title="Fixed window counter timeline" loading="lazy"></iframe>

*Interactive: Time is split into fixed one-minute windows, each allowing 10 requests. Requests just before and just after a window boundary are both allowed, so about 20 requests can pass within a couple of seconds.*

- Count requests per fixed window (each minute); reject over the limit.
- Pros:
  - **Simple implementation:** easy to understand and implement using a request counter and fixed time intervals.
  - **Low resource overhead:** requires minimal memory and computational resources to track request counts.
  - **Efficient rate limiting:** suitable for applications with straightforward rate-limiting requirements.
- Cons:
  - **Window-boundary amplification:** requests arriving just before a window resets and just after can double the instantaneous QPS, as the counter treats them as separate intervals.
  - **Inability to reflect recent traffic:** it does not account for the distribution of requests within the window, making it poor for smoothing out traffic spikes.

:::caution[Edge burst]
100 at 0:59 and 100 at 1:00 lets 200 through in two seconds.
:::

### Sliding window log

<iframe class="viz" src="/notes/viz/rate-limiting/sliding-window-log-steps.html" title="Sliding window log stepper" loading="lazy"></iframe>

*Interactive: Limit of 2 requests per minute. The log stores timestamps: 1:00:01 and 1:00:30 are allowed; 1:00:50 is rejected because the log would hold 3; at 1:01:40 the first two have expired, leaving 1:00:50 and 1:01:40, so it is allowed.*

- Store each request's timestamp; drop those older than the window; allow if the count is under the limit.

**Advantages**

- **High accuracy:** it offers precise rate limiting with no boundary issues, ensuring the exact count of requests in the window.
- **Smooth distribution:** it prevents sudden traffic spikes at window edges, providing consistent rate enforcement.
- **Simplicity:** the logic is straightforward to understand and implement.

**Disadvantages**

- **High memory usage:** memory consumption grows linearly with request volume (**O(n)** per client), as every timestamp must be stored until it falls outside the window.
- **Scalability issues:** it is resource-intensive and not suitable for high-traffic APIs or distributed systems with many clients due to the cost of maintaining large logs.
- **Computational overhead:** tracking, pruning, and querying timestamps for every request adds processing costs compared to counter-based approaches.

### Sliding window counter

<iframe class="viz" src="/notes/viz/rate-limiting/sliding-window-counter-steps.html" title="Sliding window counter calculator" loading="lazy"></iframe>

*Interactive: Limit of 100 requests per minute. Previous window 88, current window 12, current time 2:15, so 75% of the previous window overlaps the last 60 seconds: 12 + 88 x 0.75 = 78.*

- Weighted mix of the current and previous fixed windows. Example: previous minute 90, current 20, 15 s of the previous window still overlaps: `estimate = 20 + 90 × 15/60 = 42.5`.

**Advantages**

- **Low memory usage:** requires only **O(1)** memory (two counters per client) rather than storing timestamps for every request.
- **Burst prevention:** eliminates the "boundary exploit" where users could double their request rate at window edges.
- **High performance:** offers fast decision-making with constant time complexity and is easily scalable for high-traffic systems.
- **Practical accuracy:** provides a near-exact approximation (e.g. Cloudflare reports a **0.003%** error rate) that is sufficient for most use cases.

**Disadvantages**

- **Approximation error:** it is not perfectly exact because it assumes requests in the previous window are uniformly distributed.
- **Edge case permissiveness:** in rare scenarios, the weighted estimation might allow slightly more or fewer requests than the strict limit.
- **Implementation complexity:** requires more logic than fixed windows to calculate weighted counts and handle distributed clock synchronisation.

### Comparison

| Algorithm | Memory | Bursts | Use |
| --- | --- | --- | --- |
| Token bucket | Low | Allowed up to capacity | Most APIs |
| Leaky bucket | Low | Smoothed out | Steady processing (e.g. outbound to a fragile system) |
| Fixed window | Low | Possible at edges | Simple coarse limits |
| Sliding log | High | None | Exact rolling limits |
| Sliding counter | Moderate | Smoothed | Good default approximation |

## 5. High-level design

<iframe class="viz" src="/notes/viz/rate-limiting/high-level-design-steps.html" title="Rate limiter request path" loading="lazy"></iframe>

*Interactive: Clients call web servers, which ask the rate limiter (backed by a cache and a database) whether the request ID is within its allowance, then forward allowed requests to the API servers. Example counters: ID 100 allowed 5, count 4; ID 101 allowed 5, count 4.*

**Request path**

1. Client → API gateway.
2. Identify user or API key.
3. Load the cached policy.
4. **Atomically** check and consume quota in Redis.
5. Forward, or return 429 with `Retry-After` and `X-RateLimit` headers.

<iframe class="viz" src="/notes/viz/rate-limiting/components-steps.html" title="Rate limiter components" loading="lazy"></iframe>

*Interactive: Components: a client identifier builder and a decision-maker, with a rule cache fed by a rule retriever from the rule database; allowed requests go through a request processor to the servers; rejected requests are either discarded (429 or 503) or placed on a queue.*

- **Control plane:** a rules database (per customer, endpoint, plan) and a rules retriever that refreshes a cache on each gateway.
- **Data plane:** short-lived counters or token state in Redis. Metrics and audit logs happen asynchronously, off the hot path.
- **Client identifier builder:** key = `rate_limit:{tenant}:{api_key}:{route}:{window}`, with expiry.

:::caution[Catch]
IP-only keys unfairly group users behind NAT, while one attacker can rotate IPs.
:::

## 6. Distributed concerns

:::danger[Race condition]
Two requests both read 9 against a limit of 10 and both pass.
:::

:::tip[Fix]
Make check-and-consume one atomic operation (a Redis Lua script, or `INCR` with the check in the same script), never get-then-set.
:::

**Local vs global counters**

- Local per-instance counters are fast, but N instances each grant the full allowance.
- A shared Redis counter enforces a global limit at the cost of a network hop and a hot dependency.
- <mark>Multi-region: three regions each allowing 100/min can admit 300 globally.</mark> Options: a global store (slow), preallocated regional budgets, or an explicitly approximate global limit.
- Sticky sessions do not save you: requests still reach different instances and regions.

**Failure policy when the counter store is down**

- **Fail open:** allow requests; available but limits can be exceeded. Fine for most read APIs.
- **Fail closed:** reject; protects sensitive operations (login, payments) but causes outages.
- **Local fallback:** a conservative per-instance cap from the cached policy.

**Monitor:** allowed vs blocked, 429 rate, limiter p99 latency, hot keys, Redis errors.

## 7. Where it shows up in interviews

- **Design a rate limiter** (SDI vol 1, ch. 4): this whole page.
- As a component: API gateway in every public API; login brute-force protection; spam limits on posting (news feed); protecting third-party APIs you call.

:::tip[Say it in the interview]
Name the key you limit on, the algorithm, where state lives, and what happens if Redis is down.
:::

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · How do rate limiting, load shedding and load levelling differ?</strong></summary>

**Answer:** Rate limiting enforces a quota per client even when healthy. Load shedding rejects requests when the system is saturated. Load levelling queues asynchronous work and processes it at a steady rate.

</details>

<details>
<summary><strong>02 · What should an API return when a client exceeds its limit?</strong></summary>

**Answer:** HTTP 429 Too Many Requests, with `Retry-After` and rate-limit headers so the client knows when to back off.

</details>

<details>
<summary><strong>03 · What two parameters define a token bucket, and what does each control?</strong></summary>

**Answer:** Capacity controls the largest burst; refill rate controls the sustained rate.

</details>

<details>
<summary><strong>04 · Explain the fixed window edge problem with numbers.</strong></summary>

**Answer:** With 100 per minute, a client sends 100 at 0:59 and 100 at 1:00. Both windows allow them, so 200 requests pass in about two seconds.

</details>

<details>
<summary><strong>05 · Previous window 90 requests, current 20, 15 seconds of overlap with a 60 s window. What does the sliding window counter estimate?</strong></summary>

**Answer:** 20 + 90 × 15/60 = 42.5 requests. Include the incoming request when comparing with the limit.

</details>

<details>
<summary><strong>06 · Why is client-side rate limiting not enough?</strong></summary>

**Answer:** Clients can be modified or bypassed. Limits must be enforced by infrastructure you control.

</details>

<details>
<summary><strong>07 · Two concurrent requests both see a count of 9 against a limit of 10. What goes wrong and how do you fix it?</strong></summary>

**Answer:** Both pass with a get-then-set, so 11 requests are allowed. Make the check and increment one atomic operation, such as a Redis Lua script.

</details>

<details>
<summary><strong>08 · You have three regions each enforcing 100 requests/minute locally. What is the real global limit, and what are your options?</strong></summary>

**Answer:** Up to 300. Use a global shared store (slower), split the budget between regions, or accept an approximate limit.

</details>

<details>
<summary><strong>09 · Redis, which holds your counters, goes down. Fail open or closed?</strong></summary>

**Answer:** Decide per endpoint. Fail open for ordinary APIs to stay available; fail closed for sensitive ones like login or payments; or fall back to a conservative local limit.

</details>

<details>
<summary><strong>10 · Why is limiting by IP address alone a problem?</strong></summary>

**Answer:** Many users can share one IP behind NAT (offices, mobile carriers), so they get throttled together, while one attacker can rotate IPs. Prefer authenticated user or API key, combined with the route.

</details>

<details>
<summary><strong>11 · Which algorithm would you choose for a public API and why?</strong></summary>

**Answer:** Token bucket: it allows short bursts, which real clients produce, while capping the sustained rate, and needs very little memory per key.

</details>

---

**Sources:** your Rate Limiter notes; System Design Interview vol 1, ch. 4; Building Microservices, ch. 9 (API keys and gateway limits).
