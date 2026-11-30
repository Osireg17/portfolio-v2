---
title: "Fan-out: Push vs Pull"
description: Push versus pull as a core trade-off, news feed fan-out on write versus on read and the celebrity hybrid, notify-then-pull, and where the choice shows up in notifications, monitoring, CDNs and brokers.
sidebar:
  order: 4
---

:::note[Key points]
- **Push:** the producer sends as soon as data exists. Low latency; the producer sets the pace and can overwhelm slow consumers.
- **Pull:** consumers ask when ready. Natural backpressure; delay up to the polling interval; wasted polls.
- **News feed:** fan-out on write (push posts into followers' feed caches) makes reads cheap; fan-out on read (merge at read time) avoids huge write amplification.
- The **follower distribution** is the key load parameter. Use a **hybrid**: push for normal users, pull for celebrities.
- Other places: notifications (notify then pull), monitoring (pull scrapes vs push agents), CDN (push vs pull), brokers (Kafka consumers pull; RabbitMQ pushes).
:::

## 1. The core trade-off

> Push: the producer decides when you get data. Pull: you decide when you ask for it.

| | Push | Pull |
| --- | --- | --- |
| Delay | Minimal | Up to the polling interval |
| Who sets the pace | Producer; slow consumers overwhelmed | Consumer; natural backpressure |
| Producer state | Who to send to, whether it arrived | Little |
| Wasted work | Sending to inactive consumers | Empty polls |
| Failure handling | Producer retries, buffers or drops | Consumer asks again later |
| Scales badly when | One producer fans out to a huge audience | Many consumers poll often for rare changes |

<iframe class="viz" src="/notes/viz/fan-out-push-vs-pull/push-pull-steps.html" title="Push versus pull, step by step" loading="lazy"></iframe>

## 2. News feed fan-out

**DDIA ch. 1 (Twitter):**

- Option 1, on read: query the tweets of everyone you follow and merge. Twitter started here but could not keep up with home-timeline reads.
- Option 2, on write: keep a cached timeline per user and insert each new tweet into every follower's timeline. Reads outnumber tweets by about 100x, so doing work on write wins.

:::caution[Cost]
~4.6k tweets/s × ~75 followers ≈ 345k timeline writes/s. Some accounts have 30M+ followers, so one tweet means 30M writes.
:::

:::note[End state: hybrid]
Fan out on write for most users; fetch celebrity tweets at read time and merge.
:::

| | Fan-out on write | Fan-out on read |
| --- | --- | --- |
| Pros | Fresh feeds, fast reads | No waste, no hot key |
| Cons | Slow for users with many followers (hot key); wasted on inactive users | Slow reads |

<iframe class="viz" src="/notes/viz/fan-out-push-vs-pull/feed-fanout-steps.html" title="News feed fan-out: write, read and hybrid" loading="lazy"></iframe>

- **Pipeline:** new post → fetch follower IDs from the graph DB → filter (muted, privacy) → message queue → fan-out workers write **post IDs** into each follower's feed cache (capped length) → on read, hydrate IDs from user and post caches.

<iframe class="viz" src="/notes/viz/fan-out-push-vs-pull/feed-fanout-pipeline-diagram.html" title="Feed fan-out pipeline: post, follower lookup, filter, queue, workers and a feed cache of post IDs" loading="lazy"></iframe>

- Store IDs, not full posts: edits and deletes stay in one place and the cache stays small.
- Only keep feeds for active users; rebuild on login for inactive ones.

## 3. Other places the choice appears

- **Notifications:** pushing every change is expensive; polling often is wasteful. **Notify, then pull**: send a tiny "something changed" message and let the client fetch (Google Drive sync).
- **Cache coherence (van Steen):** push invalidations when copies have many readers (edges, shared caches); let copies pull on expiry when they have few (a browser).
- **Monitoring:** pull (Prometheus scraping) controls load and detects dead targets; push suits short-lived jobs and hosts behind firewalls. Large systems mix both.
- **CDN:** push known-popular content ahead of time; pull the long tail on first request.
- **Brokers:** push (RabbitMQ) gives low latency but can flood consumers; pull (Kafka) lets consumers batch and pace themselves.

## 4. Hybrids are the usual answer

:::tip[Rule of thumb]
- Notify then pull.
- Push for the common case, pull for the extreme case (celebrities).
- Push with a pull fallback for clients that were offline.
:::

## 5. Where it shows up in interviews

- News feed, Twitter timeline, Instagram feed: the central deep dive.
- Notification systems, chat group delivery (large groups fetch on open).

:::tip[Say it in the interview]
"I would push new posts into followers' feed caches for normal accounts so reads are cheap, and pull celebrity posts at read time and merge them, because the follower distribution makes pure push explode on a few accounts."
:::

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · Why did Twitter move from fan-out on read to fan-out on write, and what did it cost?</strong></summary>

**Answer:** Timeline reads were about 100 times more frequent than tweets, so precomputing timelines made the common operation cheap. The cost was write amplification: ~4.6k tweets/s became ~345k timeline writes/s.

</details>

<details><summary><strong>02 · Why is pure push still not enough?</strong></summary>

**Answer:** A celebrity with tens of millions of followers would trigger tens of millions of writes per tweet. Their tweets are excluded from fan-out and merged at read time.

</details>

<details><summary><strong>03 · Why store only post IDs in the feed cache?</strong></summary>

**Answer:** IDs keep the cache small, and post content, edits and deletes live in one place. Reads hydrate the IDs from post and user caches.

</details>

<details><summary><strong>04 · What does "the follower distribution is the key load parameter" mean for a design?</strong></summary>

**Answer:** The fan-out cost depends on how followers are distributed, not the average. Describe the load (including the long tail) before choosing push, pull or a hybrid.

</details>

<details><summary><strong>05 · Describe "notify, then pull" and why it is attractive.</strong></summary>

**Answer:** Send a tiny message saying something changed; the client fetches the data when ready. Low latency without pushing large payloads to clients that may not need them.

</details>

<details><summary><strong>06 · When should a metrics system pull, and when push?</strong></summary>

**Answer:** Pull for long-lived services you can reach: the collector controls load and notices dead targets. Push for short-lived jobs or hosts behind firewalls.

</details>

<details><summary><strong>07 · Kafka consumers pull. Why is that useful even though messages arrive quickly?</strong></summary>

**Answer:** Consumers control their own pace and batch size, so a slow consumer falls behind (lag) instead of being overwhelmed, and can catch up or replay later.

</details>

---

**Sources:** your Design Trade-offs (Push vs Pull Architecture) notes; DDIA ch. 1 and 11; System Design Interview vol 1, ch. 11 and 15; van Steen, Distributed Systems, ch. 7.
