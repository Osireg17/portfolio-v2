---
title: Requirements and Estimation
description: Scoping a design with functional and non-functional requirements, the answering framework, and back-of-the-envelope estimation with the numbers worth knowing.
sidebar:
  order: 1
---

:::note[Key points]
- Spend the first 5 to 10 minutes on requirements. Functional requirements say what the system does; non-functional requirements say how well (latency, availability, consistency, scale).
- Quantify non-functional requirements: "p99 under 200 ms", "99.9% available", not "fast" and "reliable".
- Back-of-the-envelope estimation (BOTEC) is about the process: round numbers, write assumptions down, label units.
- The usual estimates: daily active users, QPS and peak QPS, read:write ratio, storage per day and over N years, bandwidth, cache size, number of servers.
- Know the orders of magnitude: memory is about 100x faster than SSD, SSD far faster than disk seeks, and cross-continent round trips cost tens of milliseconds.
:::

## 1. Why requirements come first

> A flaw found on the whiteboard costs nothing to fix; one found after building means tearing things down.

- Design turns a problem into a plan.
- <mark>A design that answers a different question from the one asked fails, however good it is.</mark>
- The interviewer is checking whether you can turn a vague prompt into a clear scope, the way two colleagues would on a real ambiguous problem.

## 2. Functional requirements

What users can do. Keep to the top three; everything else is out of scope unless the interviewer says otherwise.

- Phrase them as "users should be able to...": post a tweet, follow a user, see a home timeline.
- Agree what is **out of scope** out loud (analytics, admin tools, search) so you are not marked down for leaving it out.

Useful clarifying questions (from your old notes and SDI ch. 3):

- Which features matter most? Web, mobile or both?
- How many users now, and how fast is it growing?
- What are the inputs and outputs?
- Read-heavy or write-heavy? What is the read:write ratio?
- Is there an existing stack or constraint we must use?

## 3. Non-functional requirements

How well the system must behave. These drive almost every deep dive.

| Quality | Question to ask | Example |
| --- | --- | --- |
| Scale | Users, requests, data volume, growth | 100M DAU, 10:1 reads to writes |
| Latency | Which operations must be fast, and at which percentile? | Feed loads in p99 under 300 ms |
| Availability | What happens if it is down? Which parts matter most? | 99.99% for reads, writes can degrade |
| Consistency | Can a user see stale data? For how long? | Strong for bookings, eventual for likes |
| Durability | Can we ever lose data? | Never lose a payment |
| Security and compliance | PII, regulation, data residency | GDPR, PCI |

:::tip[Data checklist (from your old notes)]
Data size and growth, how it is used, read/write intensity, consistency, durability, privacy rules.
:::

## 4. The answering framework

Hello Interview's order, which you are using:

1. **Requirements** (functional and non-functional)
2. **Core entities**: the nouns the API and data model are built on
3. **API**: one endpoint per functional requirement
4. **Data flow**: only if the system is a pipeline
5. **High-level design**: boxes and arrows that satisfy each functional requirement, one at a time
6. **Deep dives**: use the non-functional requirements to find bottlenecks and failure points, and fix them

**SDI vol 1 (ch. 3): the same shape with a clock**

| Step | Time |
| --- | --- |
| Scope the problem | 3 to 10 min |
| High-level design and buy-in | 10 to 15 min |
| Deep dive | 10 to 25 min |
| Wrap up | 3 to 5 min |

:::tip[Do]
Keep talking, write assumptions down, justify numbers, offer trade-offs, check in with the interviewer.
:::

:::danger[Don't]
Jump to a solution, write code, name technologies before the boxes make sense, invent numbers, fake knowledge.
:::

## 5. Back-of-the-envelope estimation

> A BOTEC is a rough calculation that tells you which designs could work. The process matters more than the answer.

**Memory units**

Each unit is 1,024 of the one before it.

| Unit | Size |
| --- | --- |
| Kilo byte (KB) | 1 KB = 1,024 bytes |
| Mega byte (MB) | 1 MB = 1,024 KB |
| Giga byte (GB) | 1 GB = 1,024 MB |
| Tera byte (TB) | 1 TB = 1,024 GB |
| Peta byte (PB) | 1 PB = 1,024 TB |
| Hexa (exa) byte (EB) | 1 EB = 1,024 PB |
| Zetta byte (ZB) | 1 ZB = 1,024 EB |
| Yotta byte (YB) | 1 YB = 1,024 ZB |
| Bronto byte (informal) | 1 bronto byte = 1,024 YB |
| Geop byte (informal) | 1 geop byte = 1,024 bronto bytes |

**Tips (SDI ch. 2)**

- Round aggressively: 99,987 / 9.1 becomes 100,000 / 10.
- Write assumptions down so you can refer back to them.
- Label units. "5" is ambiguous; "5 MB" is not.
- <mark>A day is about 100,000 seconds (86,400), which makes QPS maths easy.</mark>

**Powers of two**

| Power of 2 | Power of 10 (approx.) | Approximate value | Short name |
| --- | --- | --- | --- |
| 2¹⁰ | 10³ | 1 thousand | 1 KB |
| 2²⁰ | 10⁶ | 1 million | 1 MB |
| 2³⁰ | 10⁹ | 1 billion | 1 GB |
| 2⁴⁰ | 10¹² | 1 trillion | 1 TB |
| 2⁵⁰ | 10¹⁵ | 1 quadrillion | 1 PB |

**Easy way to remember:**

- 10³ = Thousand (KB)
- 10⁶ = Million (MB)
- 10⁹ = Billion (GB)
- 10¹² = Trillion (TB)
- 10¹⁵ = Quadrillion (PB)

**Note:** These are approximations. For example, 2¹⁰ = 1,024, whereas 10³ = 1,000.

**Latency numbers worth knowing**

| Operation | Latency |
| --- | --- |
| L1 cache reference | ~1 ns |
| Main memory reference | ~100 ns |
| Read 1 MB from memory | ~10 µs |
| Read 1 MB sequentially from SSD | ~200 µs to 1 ms |
| Disk seek | ~4 to 10 ms |
| Round trip within a datacenter | ~0.5 ms |
| Packet California to Europe and back | ~150 ms |

:::caution[What the latency table tells you]
- Memory is fast, disk is slow: avoid disk seeks.
- Simple compression is cheap: compress before sending over the network.
- Cross-region calls are expensive.
:::

**Rough throughput per node**

| Component | QPS (order of magnitude) |
| --- | --- |
| Relational database (MySQL/Postgres) | ~1,000s |
| Key-value store | ~10,000s |
| In-memory cache (Redis/Memcached) | ~100,000 to 1,000,000 |

**CPU, memory and I/O bound work (your Grokking notes)**

- CPU-bound (hashing, compression): fastest, call it X.
- Memory-bound (reading from RAM): roughly 10X.
- I/O-bound (disk or network): roughly 100X.

Server types in a datacenter differ: web servers are CPU-heavy, application servers need lots of RAM, storage servers need lots of disk.

<iframe class="viz" src="/notes/viz/requirements-and-estimation/server-profiles-steps.html" title="Server resource profiles" loading="lazy"></iframe>

*Interactive: three bar charts of resource demand. Web server: RAM low, processor high, hard drive low. Application server: RAM high, processor medium, hard drive medium. Storage server: RAM low, processor medium, hard drive high.*

**How many requests can one server handle?**

- Assume a 64-core 3.5 GHz server, one cycle per instruction, 3.5 million instructions per request.
- Each core: 3.5 billion / 3.5 million = **about 1,000 CPU-bound requests per second**.
- Whole server: <mark>about 64,000 requests per second</mark>.

The CPU time a request needs is:

$$
CPU_{\text{time per program}} = \text{Instructions}_{\text{per program}} \times \text{CPI} \times CPU_{\text{time per clock cycle}}
$$

With a 3.5 GHz clock there are $3.5 \times 10^9$ cycles per second, so one cycle lasts $\frac{1}{3.5 \times 10^9}$ seconds. Then:

$$
CPU_{\text{time per program}} = (3.5 \times 10^6) \times 1 \times \frac{1}{3.5 \times 10^9} = 0.001 \text{ second}
$$

One core runs $\frac{1}{10^{-3}} = 1000$ requests per second, so a 64-core server runs 64,000.

<iframe class="viz" src="/notes/viz/requirements-and-estimation/server-capacity-steps.html" title="Requests per second one server can handle" loading="lazy"></iframe>

*Interactive: step-by-step working of the calculation above. One clock cycle at 3.5 GHz is about 0.29 ns; 3.5 million instructions at 1 cycle each take 0.001 s (1 ms) per request; one core handles 1,000 requests per second; 64 cores handle 64,000. The last step lets you change cores, GHz, instructions per request and CPI.*

## 6. Worked example: Twitter-like service (SDI ch. 2)

Assumptions: 300M monthly active users, 50% use it daily, 2 tweets per user per day, 10% of tweets have media, keep data 5 years.

- DAU = 300M × 50% = 150M
- Write QPS = 150M × 2 / ~100,000 s ≈ 3,000 to 3,500
- Peak QPS ≈ 2 × average ≈ 7,000
- Media per day = 150M × 2 × 10% × 1 MB = 30 TB
- Media over 5 years = 30 TB × 365 × 5 ≈ 55 PB

:::tip[Then use the numbers]
- 7,000 writes per second is more than one relational database comfortably takes, so you need **sharding or a write-optimised store**.
- 55 PB of media belongs in **blob storage behind a CDN**, not in the database.
:::

**Read load matters more than the average.**

- DDIA's Twitter example: about **4.6k tweets per second**, but home timeline reads ran at about **300k per second**.
- Because reads outnumber writes so heavily, Twitter precomputes timelines on write (fan-out on write).
- <mark>The follower distribution is the key load parameter: a user with 30M followers turns one tweet into 30M timeline writes.</mark>

## 7. Where it shows up in interviews

- Every question starts here. A design is only as good as the requirements it meets.
- Interviewers often skip estimation unless it changes a decision. Do the numbers that drive a choice (sharding, caching, blob storage), and say so.

:::tip[Say it in the interview]
"We said p99 under 200 ms, so the feed read path needs a cache." Use the non-functional requirements to steer every deep dive.
:::

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · What is the difference between a functional and a non-functional requirement? Give one of each for a chat app.</strong></summary>

**Answer:** Functional is what users can do (send a message to a group). Non-functional is how well it behaves (messages delivered within 500 ms at p99, never lost).

</details>

<details>
<summary><strong>02 · Why should non-functional requirements be numbers?</strong></summary>

**Answer:** Numbers decide the design. "Fast" cannot be designed for, but "p99 under 200 ms" tells you whether you need a cache, a CDN or precomputation.

</details>

<details>
<summary><strong>03 · Roughly how many seconds are in a day, and why is that useful?</strong></summary>

**Answer:** 86,400, rounded to 100,000. Dividing daily totals by 10⁵ gives QPS quickly.

</details>

<details>
<summary><strong>04 · 100M DAU each make 10 reads and 1 write a day. Estimate average read and write QPS and peak read QPS.</strong></summary>

**Answer:** Reads: 1B / 10⁵ ≈ 10,000 QPS. Writes: 100M / 10⁵ ≈ 1,000 QPS. Peak reads at about 2 to 3 times average: 20,000 to 30,000 QPS.

</details>

<details>
<summary><strong>05 · Roughly how much faster is reading from memory than a disk seek?</strong></summary>

**Answer:** A memory reference is about 100 ns and a disk seek about 10 ms, so around 100,000 times. That is why caching hot data in RAM matters so much.

</details>

<details>
<summary><strong>06 · Your estimate shows 50 PB of user uploads over five years. What does that tell you about the design?</strong></summary>

**Answer:** The files go in blob or object storage, with only metadata in the database, and are served through a CDN. You also need lifecycle rules such as moving cold data to cheaper storage.

</details>

<details>
<summary><strong>07 · Why did Twitter's load make fan-out on write the better choice, and when did it break down?</strong></summary>

**Answer:** Timeline reads outnumbered tweets by about two orders of magnitude, so doing work at write time made reads cheap. It broke down for celebrities with tens of millions of followers, so their tweets are merged in at read time instead.

</details>

<details>
<summary><strong>08 · Rank by order of magnitude the per-node QPS of a relational database, a key-value store and an in-memory cache.</strong></summary>

**Answer:** Relational database thousands, key-value store tens of thousands, cache hundreds of thousands to a million.

</details>

<details>
<summary><strong>09 · List the steps of the Hello Interview framework in order.</strong></summary>

**Answer:** Requirements, core entities, API, data flow (if relevant), high-level design, deep dives.

</details>

<details>
<summary><strong>10 · Name three mistakes to avoid in the first ten minutes.</strong></summary>

**Answer:** Jumping to a solution before scoping, not stating what is out of scope, and quoting numbers without explaining where they come from.

</details>

---

**Sources:** your Introduction (back-of-the-envelope) and System Design hub notes; System Design Interview vol 1, ch. 2 and 3; DDIA ch. 1 (Describing Load); Hello Interview delivery framework.
