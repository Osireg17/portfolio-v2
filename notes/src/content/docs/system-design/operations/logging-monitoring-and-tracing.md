---
title: Logging, Monitoring and Tracing
description: Structured logs and a distributed logging pipeline, metrics and time-series monitoring, pull versus push, client-side monitoring, correlation IDs and tracing, synthetic monitoring, and SLIs, SLOs, SLAs and error budgets.
sidebar:
  order: 1
---

:::note[Key points]
- Three signals: **logs** (discrete events), **metrics** (numbers over time), **traces** (one request's path through services).
- Logs: structured (JSON), levelled, sampled where volume is high, never containing secrets or PII, shipped asynchronously to central storage and a search index.
- Metrics live in a **time-series database**; collect by **pull** (scrape) or **push**, or a hybrid hierarchy at scale. Alert on rules, show on dashboards.
- **Correlation IDs** passed through every call and event let you reconstruct a request across services; tracing tools (Jaeger, Zipkin) visualise it.
- Server-side monitoring misses problems outside your network (DNS, BGP, ISP). **Client-side** agents reporting to an independent collector catch them.
- **Synthetic (semantic) monitoring:** run fake transactions in production to check the system actually works end to end.
- Define **SLIs** (what you measure), **SLOs** (targets) and **SLAs** (promises); alert on symptoms users feel.
:::

## 1. Why logging and monitoring?

- Trace flows across services, debug failures, watch performance, detect security issues, and meet compliance.
- Individual server logs give no aggregate view, need manual reading and keep no trends. A central system correlates, alerts and shows history.

> "You cannot scale what you cannot measure": monitoring finds the next bottleneck.

## 2. Logging

**Good practice**

- **Structured** (JSON with consistent fields) so logs can be parsed, filtered and joined.
- **Levels:** DEBUG, INFO, WARN, ERROR, FATAL. Production usually WARN and above (plus key INFO); DEBUG in test.
- **Restrain volume:** log what helps debug or audit. **Sample** high-frequency events (likes), but never sample audit or financial records.
- **No secrets or PII** (passwords, card numbers); mask or encrypt where unavoidable.
- **Security:** encrypt in transit and at rest; access control; patch logging libraries (Log4Shell, CVE-2021-44228, let attackers execute code through logged input); never log unsanitised input that a library might interpret.

**Designing a distributed logging service**

- **Requirements:** write logs, search them, store them durably, one place to view them; low latency (must not slow the app), scalable, available.
- **API:** write(unique\_id, message) where the ID combines application, service and timestamp; search(keyword).
- **Building blocks:** pub/sub (or Kafka), blob storage, distributed search.
- **Server level:** a **log accumulator** agent on each server collects from local services, buffers locally and ships asynchronously on low-priority threads to pub/sub.

<iframe class="viz" src="/notes/viz/logging-monitoring-and-tracing/log-pipeline-steps.html" title="A log line travels from the app to search" loading="lazy"></iframe>

- **Datacenter level:** several pub/sub instances, then:

| Component | Job |
| --- | --- |
| Filterer | Organises logs per application in blob storage |
| Error / alert aggregators | Surface problems |
| Expiration checker | Deletes or archives old logs (days for ordinary logs, years for compliance) |
| Indexer | Feeds search |
| Visualiser | One view |

<iframe class="viz" src="/notes/viz/logging-monitoring-and-tracing/logging-architecture-diagram.html" title="Distributed logging: agents, pub/sub, then filterer, alerts, indexer and expiry, feeding blob storage, search and one dashboard" loading="lazy"></iframe>

:::tip[Real-world stack]
Agents (Fluentd/Fluent Bit) → Kafka → Elasticsearch → Kibana, with cold logs in S3. Facebook ships petabytes of logs a day through Scribe.
:::

- Multi-tenant systems may need separate pipelines per tenant.

## 3. Metrics and server-side monitoring

**What to monitor:** process crashes, per-process resources, server health (CPU, memory, disk, network), hardware faults, connectivity to dependencies, network devices (switches, load balancers), power, DNS and routing, latency between datacenters, service health across regions.

**Useful frameworks**

| Framework | For | Signals |
| --- | --- | --- |
| **RED** | Request-driven services | Rate, Errors, Duration |
| **USE** | Resources | Utilisation, Saturation, Errors |
| **Four golden signals** (Google SRE) | Any service | Latency, traffic, errors, saturation |

- Always percentiles for latency.

**Design (Grokking)**

- **Time-series database** for metrics (fast ingest, range queries, downsampling).
- **Data collector** gathers metrics; **service discoverer** (EC2, Kubernetes, Consul) finds new targets.
- **Rules and actions database** for alert conditions; **alert manager** notifies (email, Slack, pager); **query service**; **dashboards**; blob storage for history.

<iframe class="viz" src="/notes/viz/logging-monitoring-and-tracing/metrics-architecture-diagram.html" title="Metrics monitoring: collector, service discoverer, time-series database, rules and alerts, query service and dashboards" loading="lazy"></iframe>

**Pull vs push**

|  | Pull (Prometheus) | Push |
| --- | --- | --- |
| Pros | Collector controls load and schedule; notices dead targets | Suits short-lived jobs and firewalled hosts |
| Cons | Needs service discovery | Receiver can be overwhelmed; a silent agent is ambiguous |

- **Hybrid hierarchy at scale:** secondary monitors pull from groups of servers (e.g. one per 5,000), push to a primary per datacenter, which forwards to a global service. Add secondaries to grow.

<iframe class="viz" src="/notes/viz/logging-monitoring-and-tracing/pull-push-steps.html" title="Pull, push and the hybrid monitoring hierarchy" loading="lazy"></iframe>

**Heat maps** show thousands of servers at once, arranged by datacenter, cluster, row and rack; a live/dead bit per server means a million servers fit in ~125 KB.

**Data growth:** retention policies, downsampling old data, archiving to blob storage.

## 4. Client-side monitoring

> Some failures happen outside your infrastructure and never show in server logs: DNS failures, BGP route leaks (a peer ISP announcing wrong routes, as happened to Google), ISP or CDN problems.

:::caution
A drop in traffic may be the only hint.
:::

- **Probers** at global vantage points check reachability, but cannot cover every network or behave like real users.
- Better: an **agent in the client app** reports failures to an **independent collector** in a separate failure domain (different domain, IPs, provider), so reports get through even when your service is unreachable; reports are deferred if the user's own connection is down.
- Respect privacy: user consent, minimal data, encryption.

<iframe class="viz" src="/notes/viz/logging-monitoring-and-tracing/client-monitoring-steps.html" title="Client-side monitoring catches what servers cannot see" loading="lazy"></iframe>

## 5. Tracing and correlation IDs

> One user action can trigger many downstream calls and events. When the payment service logs an error, which request caused it?

:::note[Correlation ID (Building Microservices)]
Generate a unique ID at the edge, pass it on every call and event, and include it in every log line. Log aggregation can then show the whole chain.
:::

```txt
16:01:01 Web-Frontend    INFO  [abc-123] Register
16:01:02 RegisterService INFO  [abc-123] RegisterCustomer
16:01:03 PostalSystem    INFO  [abc-123] SendWelcomePack
16:01:03 EmailSystem     INFO  [abc-123] SendWelcomeEmail
16:01:03 PaymentGateway  ERROR [abc-123] ValidatePayment
```

- **Distributed tracing** (OpenTelemetry, Jaeger, Zipkin) records **spans** (timed operations with parent IDs) so you see a waterfall of where time went. Usually sampled.
- Standardise: every service must pass the IDs on, which is easiest with shared libraries or a service mesh.

<iframe class="viz" src="/notes/viz/logging-monitoring-and-tracing/correlation-trace-steps.html" title="Correlation IDs and distributed traces" loading="lazy"></iframe>

## 6. Synthetic (semantic) monitoring

- Run fake transactions through production continuously and alert if the expected result does not appear (Building Microservices: a fake pricing event every minute, alert if not repriced in time).
- Often a better health signal than low-level metrics, which are noisy; keep the metrics for diagnosis.

:::caution
Use fake users and data, and make sure tests cannot trigger real side effects (the shop that accidentally ordered washing machines).
:::

## 7. SLIs, SLOs, SLAs and alerting

| Term | Meaning | Example |
| --- | --- | --- |
| **SLI** | A measurement | Share of requests under 300 ms; share returning 2xx |
| **SLO** | Internal target for it | 99.9% over 30 days |
| **SLA** | External promise with penalties, looser than the SLO | 99.5% or credits |

:::note
The gap from the SLO to 100% is the **error budget**: spend it on releases; when it is gone, slow down and fix reliability.
:::

<iframe class="viz" src="/notes/viz/logging-monitoring-and-tracing/slo-error-budget-steps.html" title="SLI, SLO, SLA and the error budget" loading="lazy"></iframe>

- **Alerting:** page on symptoms users feel (error rate, latency, SLO burn rate), not every CPU spike; route lower-severity issues to tickets; every alert needs a runbook.
- **Health check endpoints:** liveness (is the process alive?) and readiness (can it serve traffic now?); keep load balancer checks shallow.

## 8. Where it shows up in interviews

- Design a logging, metrics or monitoring system (ELK, Prometheus-style).

:::tip[Say it in the interview]
Any design's wrap-up: "I would monitor p99 latency, error rate and queue lag, with correlation IDs for tracing and alerts on SLO burn."
:::

- Ad-click aggregation and metrics pipelines overlap with stream processing.

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · What are the three observability signals and what does each answer?</strong></summary>

**Answer:** Logs (what happened in a specific event), metrics (how much and how often over time), traces (where one request spent its time across services).

</details>

<details><summary><strong>02 · Why structured logs?</strong></summary>

**Answer:** Consistent fields (JSON) can be parsed, filtered, indexed and joined across services, unlike free text from print statements.

</details>

<details><summary><strong>03 · When should you not sample logs?</strong></summary>

**Answer:** For records where every event matters: audit trails, financial transactions, security events.

</details>

<details><summary><strong>04 · How does a log accumulator avoid slowing the application?</strong></summary>

**Answer:** It buffers logs locally and ships them asynchronously on low-priority threads to a pub/sub system, so the request path never waits on log storage.

</details>

<details><summary><strong>05 · Why use a time-series database for metrics?</strong></summary>

**Answer:** Metrics are high-volume timestamped values queried by time range and aggregate; time-series stores are optimised for fast ingestion, range queries, downsampling and retention.

</details>

<details><summary><strong>06 · Pull vs push metrics collection?</strong></summary>

**Answer:** Pull lets the collector control load and spot dead targets but needs service discovery. Push suits short-lived jobs and firewalled hosts but can overwhelm the receiver and silence is ambiguous.

</details>

<details><summary><strong>07 · Your servers look healthy but users in one country cannot reach you. How would you find out?</strong></summary>

**Answer:** Client-side monitoring: in-app agents report failures to an independent collector outside your failure domain, plus external probers and watching for regional traffic drops. Causes include DNS or BGP problems.

</details>

<details><summary><strong>08 · What is a correlation ID and how do you make it work?</strong></summary>

**Answer:** A unique ID created at the edge for each request and passed on every downstream call and event, logged in every line, so the whole chain can be reconstructed. Every service must propagate it, ideally via shared libraries.

</details>

<details><summary><strong>09 · What is semantic monitoring?</strong></summary>

**Answer:** Running synthetic transactions through production and checking the expected result appears, to test that the system works end to end, not just that servers are up.

</details>

<details><summary><strong>10 · SLI, SLO, SLA and error budget?</strong></summary>

**Answer:** SLI is what you measure; SLO is your target; SLA is the external promise with penalties; the error budget is the allowed unreliability (100% minus SLO) that you can spend on change.

</details>

<details><summary><strong>11 · What should page an on-call engineer?</strong></summary>

**Answer:** Symptoms users feel: elevated error rate, latency over target, fast SLO burn. Lower-level causes like high CPU go to dashboards or tickets.

</details>

---

**Sources:** your Distributed Logging, Monitor Server-Side Errors and Monitor Client-Side Errors notes; Building Microservices, ch. 8 (monitoring, correlation IDs, synthetic monitoring); Google SRE concepts (SLOs, golden signals).
