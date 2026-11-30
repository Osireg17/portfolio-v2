---
title: Batch and Stream Processing
description: Bounded batch jobs versus unbounded stream processing, MapReduce, event time and processing time, windows and watermarks, state and checkpoints, and lambda versus kappa architecture.
sidebar:
  order: 3
---

:::note[Key points]
- **Batch** processes a bounded input in one run (nightly reports, ML training, index builds). **Stream** processes an unbounded flow as events arrive (fraud, alerts, live dashboards, CDC).
- Batch is simple and safe: immutable inputs, outputs replaced wholesale, rerun to fix bugs.
- Streams cost you: **event time vs processing time**, late and out-of-order events, windowing, long-lived state and checkpoints.
- Window by **event time**; decide how to handle stragglers (drop and count, or publish corrections).
- A replayable **log** (Kafka) makes reprocessing and backfills easy. Prefer one code path (kappa) over separate batch and speed layers (lambda).
:::

## 1. Why streams exist

- Real data is unbounded; batch jobs artificially cut it into chunks (a day's data at the end of the day), so results lag by up to a day.

> Shrink the chunk, or process each **event** as it happens: a small, immutable, timestamped record of something that happened (a click, a purchase, a sensor reading).

<iframe class="viz" src="/notes/viz/batch-and-stream-processing/bounded-vs-unbounded-diagram.html" title="Batch cuts a stream into chunks, stream processing handles each event as it arrives" loading="lazy"></iframe>

## 2. Batch processing

:::note[Unix philosophy]
Read input, write output, leave the input unchanged, replace the previous output completely, no other side effects. Rerun freely.
:::

- **MapReduce:** map (extract key-value pairs) → shuffle (group by key, sort) → reduce (aggregate per key). Spark and Flink are newer dataflow engines that keep more in memory.
- **Benefits of immutable inputs:**
  - **Human fault tolerance:** deploy buggy code, roll it back and rerun, or switch back to the previous output. A read-write database cannot undo bad writes by rolling back code.
  - Safe automatic retry of failed tasks.
  - Fast iteration; the same input feeds many jobs.
- **Output can be a brand-new read-only database** (search index, key-value files) loaded in bulk; servers switch atomically and can switch back.
- Running time is ideally data size / throughput, but **skew** and the slowest task make it longer.
- Joins in batch: sort-merge joins (both sides partitioned by key), broadcast joins (small side copied to every worker).

<iframe class="viz" src="/notes/viz/batch-and-stream-processing/mapreduce-steps.html" title="MapReduce word count, step by step" loading="lazy"></iframe>

## 3. Stream processing

**Event time vs processing time**

| Event time | Processing time |
| --- | --- |
| The timestamp inside the event | The processor's clock when it handles the event |

- Lag comes from queueing, network faults, consumer restarts and replays, and causes out-of-order arrival.

:::caution[Catch]
Windowing by processing time creates false spikes. After a redeploy the backlog is processed in a burst and looks like a traffic surge.
:::

:::tip
Use **event time** for anything you report on.
:::

<iframe class="viz" src="/notes/viz/batch-and-stream-processing/event-time-steps.html" title="Event time versus processing time" loading="lazy"></iframe>

**Windows**

- **Tumbling:** fixed and non-overlapping (each minute).
- **Hopping / sliding:** fixed length, overlapping (5-minute window every minute).
- **Session:** grouped by gaps in a user's activity.

:::note[When is a window complete?]
You never know for sure. Use **watermarks** (an estimate that no events older than T will arrive), then either drop stragglers (count and alert) or publish corrections.
:::

<iframe class="viz" src="/notes/viz/batch-and-stream-processing/windows-steps.html" title="Tumbling, hopping and session windows" loading="lazy"></iframe>

**State and failure**

- Counting, joining and deduplicating need state that survives crashes: **checkpointing** (Flink snapshots), **microbatching** (Spark Streaming), rebuild from a changelog.
- Exactly-once processing inside the framework requires idempotent or transactional output to the sink.

<iframe class="viz" src="/notes/viz/batch-and-stream-processing/checkpoint-steps.html" title="Checkpoints, crash recovery and the sink" loading="lazy"></iframe>

**Joins**

- **Stream-stream:** match events within a window (e.g. search and click).
- **Stream-table:** enrich events with a table kept up to date by CDC.
- **Table-table:** maintain a materialised view of a join.

**Uses of streams:** fraud detection, monitoring and alerting, live dashboards, recommendations, CDC into caches and search, maintaining materialised views, complex event processing.

## 4. Replay makes streams practical

> A log-based broker keeps messages; consuming only moves an offset. Start a new consumer from yesterday's offset, write to a new output, compare, then switch.

- **Lambda architecture:** batch layer for correct historical results plus a speed layer for fresh approximate results; two code paths that must agree.
- **Kappa architecture:** only a stream processor; reprocess history by replaying the log. One code path.

<iframe class="viz" src="/notes/viz/batch-and-stream-processing/lambda-kappa-diagram.html" title="Lambda keeps batch and speed layers; kappa replays a retained log through one stream processor" loading="lazy"></iframe>

## 5. Side by side

| | Batch | Stream |
| --- | --- | --- |
| Input | Bounded, known before the run | Unbounded |
| Result delay | Minutes to a day | Milliseconds to seconds |
| Efficiency | High throughput; resources only while running | Always-on |
| Time model | Event timestamps; deterministic reruns | Event vs processing time; late events |
| State | Within the job; restart on failure | Long-lived, checkpointed |
| Reprocessing | Rerun on retained input | Replay from the log |
| Complexity | Lower | Higher |
| Typical uses | Payroll, billing, nightly reports, ML training, index builds | Fraud, alerts, live feeds, CDC |

## 6. Choosing

- Batch when results can wait and correctness over large history matters (monthly billing).
- Stream when value decays fast (fraud before the payment completes; alerts).
- Both: stream for fresh views, batch or replay for backfills and corrections.

:::tip[Say it in the interview]
"Fraud scoring must happen before the payment completes, so a stream processor over a replayable log, windowed by event time with explicit late-event handling. Monthly billing is bounded and must be exact, so batch."
:::

## 7. Where it shows up in interviews

- **Ad click aggregation, metrics, top K:** Kafka → Flink windowed counts → store; batch reconciliation.
- **News feed / recommendations:** offline batch features plus online stream updates.
- **Search index build:** batch for full rebuilds, stream for incremental updates.
- **Analytics:** CDC from OLTP into a warehouse.

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · After a redeploy, your dashboard shows a traffic spike that never happened. Why?</strong></summary>

**Answer:** Windows use processing time. Events queued while the processor was down and were handled in a burst on restart. Window by event time instead.

</details>

<details><summary><strong>02 · Why is rerunning a batch job deterministic but a processing-time stream job is not?</strong></summary>

**Answer:** Batch groups by timestamps inside the data, so when it runs does not matter. Processing-time windows depend on the clock and delays during the run.

</details>

<details><summary><strong>03 · You deployed buggy batch code that wrote wrong output. Why is recovery easy?</strong></summary>

**Answer:** Inputs are immutable and output goes to new files, so you roll back the code and rerun, or switch back to the previous output. Nothing was overwritten in place.

</details>

<details><summary><strong>04 · Events for minute 37 arrive after you reported it. What are your options?</strong></summary>

**Answer:** Drop them (and monitor how many) or publish a correction to the earlier window. Watermarks help decide when to close a window.

</details>

<details><summary><strong>05 · Name three window types.</strong></summary>

**Answer:** Tumbling (fixed, non-overlapping), hopping or sliding (fixed length, overlapping), and session (split by gaps in activity).

</details>

<details><summary><strong>06 · Lambda vs kappa architecture?</strong></summary>

**Answer:** Lambda runs a batch layer and a stream layer side by side, so you maintain two code paths that must agree. Kappa uses only stream processing and reprocesses history by replaying a retained log.

</details>

<details><summary><strong>07 · Pick batch or stream for fraud detection, month-end billing and a live leaderboard.</strong></summary>

**Answer:** Fraud: stream (must decide before the payment completes). Billing: batch (bounded, must be exact). Leaderboard: stream into a Redis sorted set, with periodic batch reconciliation.

</details>

<details><summary><strong>08 · Why is a batch job often slower than data size divided by throughput?</strong></summary>

**Answer:** Skew puts more data on some workers, and the job waits for the slowest task.

</details>

<details><summary><strong>09 · How does a stream processor survive a crash without losing its counts?</strong></summary>

**Answer:** It checkpoints state and input offsets together (or microbatches), restores the last checkpoint and replays from those offsets, with idempotent or transactional writes to the output.

</details>

---

**Sources:** your Design Trade-offs (Batch vs Stream) notes; DDIA ch. 10 and 11; System Design Interview vol 2 topics via your notes.
