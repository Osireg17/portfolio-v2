---
title: Job Scheduling and Background Work
description: Designing a distributed task scheduler, delayed and cron jobs, leases and heartbeats, retries with backoff, idempotency, partitioning for scale and the interview framing of task, job and execution.
sidebar:
  order: 5
---

:::note[Key points]
- A task scheduler accepts work, stores it durably, decides **when** and **where** it runs, retries failures and reports status.
- Grokking design: rate limiter → task submitter cluster → unique IDs → relational DB (tasks) + graph DB (dependencies as a DAG) → batching and prioritisation → distributed queue → resource manager → monitoring.
- Separate queues by urgency; promote tasks nearing their delay tolerance so nothing starves; cap execution time.
- **Delayed and cron jobs:** store jobs indexed by next run time; a poller moves due jobs into a queue; workers take **leases** (visibility timeouts) and heartbeat.
- Execution is **at-least-once**, so tasks must be **idempotent**; failing tasks go to a **DLQ**.
- Only one scheduler instance should claim each job: use row locks (SKIP LOCKED), leases with fencing, or partitioned ownership.
:::

## 1. What a task scheduler does

> Uploading a video can trigger encoding into several resolutions, copyright checks and notifications to followers. These run asynchronously so the user is not blocked.

- **Single machine:** the OS schedules processes on CPUs.
- **Distributed:** many sources (services, tenants) submit tasks to resources spread across clusters and datacenters. Facebook's Async scheduler runs billions of tasks a day, prioritising by urgency (live-stream notifications) over less urgent work (friend suggestions).

<iframe class="viz" src="/notes/viz/job-scheduling-and-background-work/os-vs-datacenter-scheduler-diagram.html" title="A single-machine OS scheduler versus a data center task scheduler" loading="lazy"></iframe>

## 2. Requirements

**Functional:** submit tasks; allocate resources; cancel tasks; monitor execution and retry or reschedule failures; use resources efficiently; release resources; show task status.

**Non-functional**

- Availability, scalability, fault tolerance.
- **Durability:** accepted tasks are never lost.
- **Bounded waiting time:** notify users if a task waits beyond a threshold.

<iframe class="viz" src="/notes/viz/job-scheduling-and-background-work/scheduler-operations-diagram.html" title="Operations between tasks and a task scheduler" loading="lazy"></iframe>

**Building blocks:** rate limiter, sequencer (unique IDs), databases, distributed queue, monitoring.

<iframe class="viz" src="/notes/viz/job-scheduling-and-background-work/scheduler-building-blocks-diagram.html" title="Building blocks of a task scheduler" loading="lazy"></iframe>

## 3. Design

<iframe class="viz" src="/notes/viz/job-scheduling-and-background-work/task-scheduler-architecture-diagram.html" title="Task scheduler: rate limiter, submitter, databases, batching, queue, resource manager and monitoring" loading="lazy"></iframe>

1. **Rate limiter:** limits submissions per client by plan.
2. **Task submitter cluster:** accepts tasks, assigns unique IDs, stores them durably. Nodes are managed by a replicated cluster manager with heartbeats so a failed submitter's work is reassigned.
3. **Databases:** a relational DB for task records; a graph DB for dependencies (a DAG), so dependent tasks run in order.
4. **Batching and prioritisation:** group tasks and push only the most urgent into the queue, by delay tolerance, execution cap and subscription level.
5. **Distributed queue:** holds ready tasks; the queue manager requeues failures up to a retry limit.
6. **Resource manager:** assigns tasks to machines by resource tier (CPU, memory, I/O), enforces limits, kills tasks that exceed them.
7. **Monitoring:** resource health, failed tasks, under-used resources.

**Task table**

| Column | Meaning |
| --- | --- |
| TaskID, UserID | Identity and owner |
| SchedulingType | Once, daily, weekly (cron) |
| TotalAttempts | Retry limit |
| ResourceRequirements | Basic, Regular, Premium tier |
| ExecutionCap | Maximum run time |
| Status | Waiting, in progress, completed, failed |
| DelayTolerance | How long it may wait before running |
| ScriptPath | What to execute |

## 4. Design considerations

**Queueing by urgency:** non-delayable (security alerts), delayable, and periodic tasks in separate queues. Tasks close to their delay tolerance are promoted, so nothing starves.

<iframe class="viz" src="/notes/viz/job-scheduling-and-background-work/urgency-queues-diagram.html" title="Separate queues for urgent, delayable and periodic tasks" loading="lazy"></iframe>

**Execution cap:** a maximum run time stops runaway tasks from hogging resources; long jobs (ML training) should checkpoint progress.

**Prioritisation and capacity:** urgent work first at peak; defer friend suggestions to off-peak; scale resources to keep a target ratio of capacity to demand.

:::caution[Idempotency]
Retries mean a task can run more than once. Make tasks idempotent (dedupe keys, state guards), especially anything that moves money or sends messages.
:::

<iframe class="viz" src="/notes/viz/job-scheduling-and-background-work/retry-idempotency-steps.html" title="Retries with and without an idempotency key" loading="lazy"></iframe>

**Untrusted code:** authenticate and authorise submitters, sandbox in containers or VMs, cap and monitor resources.

**Dead-letter queue:** tasks that keep failing are moved aside so they stop consuming resources and can be investigated.

## 5. Delayed and cron jobs

> The Grokking design schedules tasks that are ready now. "Run this at 9:00 tomorrow" or "every hour" needs more.

**Data model**

- jobs: job_id, schedule (cron expression or one-off time), payload, owner, retry policy.
- executions: (time_bucket, execution_time, job_id) → status, attempt, worker. Index or partition by the run time so finding due work is a cheap range scan.
- After each run of a cron job, compute and insert the next execution.

**Two-tier execution**

1. A **poller** runs every few seconds or minutes, queries executions due in the next window, and pushes them into a queue (SQS with a delay, Kafka, Redis sorted set by timestamp).
2. **Workers** take jobs from the queue, run them, and update status.

<iframe class="viz" src="/notes/viz/job-scheduling-and-background-work/poller-queue-workers-diagram.html" title="A poller moves due jobs from the executions table into a queue that workers consume" loading="lazy"></iframe>

**Making sure each job runs (and only once in effect)**

- **Leases / visibility timeouts:** a worker that takes a job has it hidden for N seconds and heartbeats to extend; if it dies, the job reappears for another worker.
- **Claiming rows:** SELECT ... FOR UPDATE SKIP LOCKED lets many workers pull different due rows from one table without double-claiming.
- **One poller:** elect a leader with a lease in ZooKeeper or etcd, or partition the time buckets across pollers. Use fencing tokens so a paused old leader cannot enqueue stale work.
- **At-least-once:** a worker can finish and crash before recording success, so jobs must be idempotent (execution_id as the dedupe key).
- **Retries:** exponential backoff with jitter, a maximum attempt count, then DLQ and alert.

<iframe class="viz" src="/notes/viz/job-scheduling-and-background-work/lease-heartbeat-steps.html" title="Visibility timeouts, heartbeats and worker crashes" loading="lazy"></iframe>

:::caution[Precision vs cost]
Polling every minute gives up to a minute of delay; a delay queue or timer wheel gives second-level precision. Spread popular times (everyone's job at 00:00) with jitter.
:::

<iframe class="viz" src="/notes/viz/job-scheduling-and-background-work/two-tier-scheduler-steps.html" title="Polling once a minute versus a two-tier scheduler" loading="lazy"></iframe>

## 6. Evaluation

| Property | How it is met |
| --- | --- |
| Availability | Every component is replicated; failed submitters' work is reassigned |
| Durability | Tasks stored in a replicated database before being acknowledged |
| Scalability | Add submitters, queue partitions, workers and resources independently |
| Fault tolerance | Retries with limits, execution caps, DLQ |
| Bounded waiting | Delay tolerance drives priority; users notified if exceeded |

## 7. Interview framing: task vs job, API and deep dives

> A job scheduler runs work at set times or on a repeating schedule. Start by separating the reusable task from each job that uses it.

**Entities**

- **Task:** reusable work, for example "send an email".
- **Job:** one use of a task, with its own schedule and parameters.
- **Execution:** one run of a job, with its status, attempt number and worker.

**Requirements**

- **Functional:** schedule jobs to run now, at a future time or on a recurring schedule; let users monitor job status. Out of scope: cancelling and rescheduling.
- **Non-functional:** about 10k jobs per second, jobs start within about 2 seconds of their scheduled time, at-least-once execution, durability and high availability.

**API**

| Endpoint | Purpose |
| --- | --- |
| POST /jobs (task, schedule, parameters) | Create a job and return its job ID |
| GET /jobs/{job_id} | Job status and latest execution |
| GET /jobs?user_id=&status= | List a user's jobs, filtered by status |

### Deep dive 1: run within 2 seconds of the scheduled time

- Polling the database once a minute can be up to a minute late, so one tier is not enough.
- **Two tiers:** a coarse query every few minutes pulls jobs due in the next window into a delay queue or an in-memory timer structure, which releases each job at its exact time. The database does the cheap range scan; the timer does the precision.
- Pull jobs in slightly early, by the typical queue and worker start-up time, so the work *starts* on time rather than just being enqueued on time.

### Deep dive 2: scale to 10k jobs per second

- 10k a second is about 860 million jobs a day, so one table, one poller or one queue partition will not cope.
- **Partition the executions** by time bucket plus a hash of the job ID so no partition is hot, and give each poller its own partitions.
- **Batch** claims and status updates instead of touching rows one at a time.
- **Autoscale workers** on queue depth and the age of the oldest waiting job, not on CPU.
- Spread popular times (everything at 00:00) with jitter where the product allows.

### Deep dive 3: guarantee at-least-once execution

> Decide how many times to retry (say 3) and treat the two kinds of failure differently.

**Visible failure** (a bug in the task code or bad input):

- Wrap the task in a try/catch, log the error and record it in the Executions table, setting the status to RETRYING with the attempt count.
- Put the job back on the queue with a growing delay. For example 5, 25 and 125 seconds, calculated from the attempt count and set as the message's delay when re-enqueuing.
- After the last retry, mark the execution FAILED and stop retrying.
- A managed queue such as SQS already gives you the building blocks: visibility timeouts, a receive count per message and dead-letter queues. You only write the backoff timing in the worker.

**Invisible failure** (the worker crashed or hung):

- A visibility timeout hides a received message from other workers while one worker processes it. The worker deletes the message when it succeeds. If the worker dies, the timeout expires and the message reappears for another worker.
- Use a short visibility timeout (about 30 seconds) and have the worker heartbeat by extending it (about every 15 seconds for a long job). A crashed worker's job is picked up within about 30 seconds, yet long jobs still work.
- No extra infrastructure is needed, and jobs that keep failing move to the dead-letter queue after the retry limit.

:::caution[Catch]
At-least-once means a worker can finish the work and crash before deleting the message, so the job runs twice. Every job needs an idempotency key (the execution ID). SQS limits the delay you can set on a message to 15 minutes, so very long delays need the scheduler's own timer tier rather than the queue's delay.
:::

:::tip[Say it in the interview]
"A visible failure is caught, recorded and retried with exponential backoff up to three times. An invisible failure, like a dead worker, is handled by a short visibility timeout with heartbeats, so the job reappears within about 30 seconds. After that it goes to a dead-letter queue, and every job is idempotent because delivery is at-least-once."
:::

## 8. Where it shows up in interviews

- **Design a job scheduler / cron service / reminder system.**
- Background pipelines: video transcoding, report generation, email campaigns.
- Any "do this later" requirement (send a reminder 24 hours before an event, expire a reservation after 10 minutes).

:::tip[Say it in the interview]
"Jobs live in a table indexed by next run time; a leader-elected poller moves due jobs into a queue; workers take leases and heartbeat. Execution is at-least-once, so every job is idempotent, and repeated failures go to a DLQ."
:::

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · Why store task dependencies in a graph (DAG)?</strong></summary>

**Answer:** Dependent tasks must run in order, and a DAG makes it easy to find which tasks are ready (all parents done) and to detect cycles.

</details>

<details><summary><strong>02 · How does the scheduler stop low-priority tasks starving?</strong></summary>

**Answer:** Each task has a delay tolerance; tasks approaching it are promoted to a higher-priority queue, and users are notified if it is exceeded.

</details>

<details><summary><strong>03 · What is an execution cap for?</strong></summary>

**Answer:** It bounds how long a task can hold resources, so buggy or runaway tasks cannot block others. Long jobs checkpoint and resume.

</details>

<details><summary><strong>04 · How would you store jobs so the scheduler can find what is due cheaply?</strong></summary>

**Answer:** In an executions table keyed or partitioned by run time (time bucket plus timestamp), so a poller does a range scan for the next window instead of scanning every job.

</details>

<details><summary><strong>05 · A worker dies halfway through a job. How does the job get retried?</strong></summary>

**Answer:** The worker held a lease (visibility timeout) and stops heartbeating; when the lease expires the job becomes visible again and another worker takes it.

</details>

<details><summary><strong>06 · How do you stop two pollers enqueuing the same job?</strong></summary>

**Answer:** Leader election with a lease and fencing token, or partition time buckets across pollers, or claim rows atomically with FOR UPDATE SKIP LOCKED.

</details>

<details><summary><strong>07 · Why must scheduled jobs be idempotent?</strong></summary>

**Answer:** Execution is at-least-once: a worker can complete the work and crash before recording success, so the job runs again.

</details>

<details><summary><strong>08 · Everyone schedules a job for midnight. What happens and how do you mitigate it?</strong></summary>

**Answer:** A thundering herd at 00:00. Add jitter to run times where acceptable, pre-enqueue ahead of time, and scale workers or rate-limit execution.

</details>

<details><summary><strong>09 · How would you run untrusted user code safely?</strong></summary>

**Answer:** Authenticate submitters, run tasks in sandboxed containers or VMs with resource limits and no access to other tenants, and kill tasks that exceed limits.

</details>

<details><summary><strong>10 · What is the difference between a task and a job?</strong></summary>

**Answer:** A task is reusable work (send an email). A job is one use of it with a schedule and parameters, and each run of a job is an execution with its own status and attempt count.

</details>

<details><summary><strong>11 · Why is polling the database once a minute not enough for 2-second precision?</strong></summary>

**Answer:** A job can be up to a minute late. Use two tiers: a coarse query pulls the next window of jobs into a delay queue or timer that releases each one at its exact time, slightly early to allow for worker start-up.

</details>

<details><summary><strong>12 · How do you get to 10k jobs per second?</strong></summary>

**Answer:** About 860 million jobs a day. Partition executions by time bucket plus job ID hash, give each poller its own partitions, batch claims and updates, use many queue partitions, and autoscale workers on queue depth and age of the oldest job.

</details>

<details><summary><strong>13 · How do you handle a visible failure differently from an invisible one?</strong></summary>

**Answer:** A visible failure (a bug or bad input) is caught, recorded as RETRYING and re-enqueued with exponential backoff up to the retry limit, then FAILED. An invisible failure (a dead worker) is detected when its visibility timeout expires, so the job reappears for another worker.

</details>

<details><summary><strong>14 · Why use a short visibility timeout with heartbeats instead of one long timeout?</strong></summary>

**Answer:** A long timeout means a crashed worker's job sits hidden for a long time. A short timeout, extended by heartbeats while the worker is alive, detects a dead worker within seconds and still lets long jobs run.

</details>

---

**Sources:** your Distributed Task Scheduler notes; DDIA ch. 8 (leases and fencing) and ch. 11; Hello Interview job scheduler pattern (delayed execution, and the at-least-once deep dive, which you pasted).
