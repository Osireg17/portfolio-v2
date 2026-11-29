---
title: "Architectural Styles: Monoliths, Layers, Tiers and Serverless"
description: Static, dynamic and deployment views; centralised vs decentralised; layers vs tiers; client-server, peer-to-peer, broker, pipe and filter; monoliths and serverless trade-offs.
sidebar:
  order: 4
---

:::note[Key points]
- Describe a system with three views: **static** (code modules, layers), **dynamic** (runtime components and connectors), **deployment** (machines, files, teams).
- **Layers** are logical; **tiers** are physical. Three-tier = presentation, application, data, each scaled separately.
- **Monolith:** one deployable unit. Simple, fast in-process calls; hard to scale parts independently or let many teams release separately. "Monolith first" is a valid strategy.
- **Client-server** is centralised control; **peer-to-peer** spreads control (DHTs, BitTorrent, blockchains).
- **Broker**, **pipe and filter**, **pub/sub** and **event-driven** styles decouple components through intermediaries or data flow.
- **Serverless:** functions triggered by events, pay per use, auto-scaling; watch cold starts, time limits, lock-in, and cost at steady high load.
:::

## 1. Three views of an architecture

- **Static (module) structures:** how code is organised. Decomposition, the "uses" relation, layered and class patterns.
- **Dynamic (component and connector):** runtime behaviour. Components (servers, databases), connectors (HTTP, queues), concurrency, client-server, shared data.
- **Deployment (allocation):** software mapped to hardware, files and teams (who builds what).

<iframe class="viz" src="/notes/viz/architectural-styles/layers-stack-diagram.html" title="Static view: a stack of layers" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/architectural-styles/components-connectors-diagram.html" title="Dynamic view: components and connectors" loading="lazy"></iframe>

**van Steen's framing**

- Three families of style: **layered**, **service-oriented** and **publish-subscribe**.
- **Vertical distribution:** different components on different machines (UI, processing, data).
- **Horizontal distribution:** identical replicas each handling a share.
- <mark>Scaled systems use both.</mark>

## 2. Centralised vs decentralised

| | Centralised | Decentralised |
| --- | --- | --- |
| Control | One server node coordinates clients | Spread across many nodes |
| Strengths | Simple to secure, update and manage; one clock | No single point of failure; no bottleneck; scales with nodes |
| Weaknesses | Single point of failure, bottleneck, data-loss risk | Coordination, failure detection, consistency, larger attack surface |
| Examples | Monolith, layered, client-server | P2P, blockchain, gossip clusters |

<iframe class="viz" src="/notes/viz/architectural-styles/centralised-decentralised-steps.html" title="Centralised and decentralised topologies" loading="lazy"></iframe>

> "Centralised" describes who holds control, not how many machines: a cloud service is logically centralised with thousands of servers behind it.

## 3. Layered architecture

- A stack of layers; each talks only to the one below. Goal: separation of concerns, independent development, testing and replacement.
- **Closed layers** cannot be skipped (strong separation). **Open layers** can be bypassed (less overhead, more coupling).
- **Pros:** simplicity, testability (mock the layer below), interchangeable implementations, reuse.
- **Cons:** the **ripple effect** (one new field touches every layer), glue code, logic leaking into the wrong layer, latency through many layers.

<iframe class="viz" src="/notes/viz/architectural-styles/layers-and-tiers-steps.html" title="Layers and tiers" loading="lazy"></iframe>

## 4. N-tier architecture

> **Layers are logical, tiers are physical.** Three layers in one process is one tier.

- **Presentation tier:** UI; keep it a thin client. **Business tier:** rules and processing. **Data tier:** persistence and data access.
- **Pros:** scale each tier independently, separate deploys, firewalls between tiers (database only reachable from the app tier).
- **Cons:** network hops add latency, more infrastructure and complexity.
- A server can be a client of another server: web server → application server → database server.

<iframe class="viz" src="/notes/viz/architectural-styles/n-tier-diagram.html" title="N-tier: presentation, business and data tiers" loading="lazy"></iframe>

**MVC and MVVM** organise code inside the presentation and application layers:

- **MVC:** Model (data and rules), View (rendering), Controller (handles input, calls the Model, picks the View).
- **MVVM:** the ViewModel exposes Model data for the View and holds UI logic; two-way **data binding** keeps View and ViewModel in sync. Good for UI-heavy apps and testing UI logic without a UI.

<iframe class="viz" src="/notes/viz/architectural-styles/mvc-diagram.html" title="MVC: model, view and controller" loading="lazy"></iframe>

| MVC | MVVM |
| --- | --- |
| The controller is responsible for handling user input and updating the model and the view. | The view model is responsible for handling user input and updating the model and the view. |
| The view and controller are tightly coupled. | The view and view model are loosely coupled, and the view model communicates with the view through data binding. |
| The controller does the data manipulation. | The view model does the data manipulation. |
| The view is passive and doesn't have any logic. | The view can have some logic, but it mainly handles the presentation of the data. |
| The controller updates the view every time the model changes. | The view model updates the view every time the model changes through data binding. |
| It's used mainly in web applications. | It's used mainly in web applications and JavaScript frameworks and libraries, like Angular, React, and Vue.js. |

## 5. Client-server

- Clients request; servers process and respond; one server serves many clients.
- **Thin client** (logic on the server; easy updates) vs **thick client** (logic on the device; offline, responsive).
- Validate on the client for fast feedback **and** on the server for security.

:::caution[Catch]
A request-reply over an unreliable network cannot tell a lost request from a lost reply, so non-idempotent operations need request IDs (van Steen's £10,000 transfer example).
:::

- The "server" in a diagram is usually a replicated cluster behind a load balancer.

<iframe class="viz" src="/notes/viz/architectural-styles/client-server-diagram.html" title="Client-server: several clients, one server" loading="lazy"></iframe>

## 6. Peer-to-peer

- Every peer is client and server; no central server. Variants: pure, hybrid (super peers or trackers index content), structured.
- **Structured overlays (DHTs):** key = hash(value); each node owns a key range; lookup(key) routes along a ring (Chord) in O(log N) hops. A joining node takes over keys between its predecessor and itself, which is the idea behind consistent hashing.
- **Unstructured overlays:** random neighbours; search by flooding or random walks; cope well with churn.
- **Uses:** BitTorrent, blockchains, WebRTC media paths. **Avoid** when you need strong consistency, predictable quality of service or central control.

<iframe class="viz" src="/notes/viz/architectural-styles/peer-to-peer-diagram.html" title="Peer-to-peer: peers connected directly" loading="lazy"></iframe>

## 7. Broker, pipe and filter, shared data

**Broker**

- A middleman locates servers and forwards requests, giving **location transparency**.
- Examples: CORBA, message brokers, API gateways, service registries.
- Cost: an extra hop, and it must be replicated.

<iframe class="viz" src="/notes/viz/architectural-styles/broker-steps.html" title="The broker pattern" loading="lazy"></iframe>

**Pipe and filter**

- Independent filters connected by pipes: ETL, image processing, Unix pipelines, stream processing.
- <mark>Scale the slowest filter by running it in parallel behind a queue.</mark>

<iframe class="viz" src="/notes/viz/architectural-styles/compiler-pipe-filter-diagram.html" title="A compiler as pipe and filter" loading="lazy"></iframe>

**Shared data (repository):** components read and write a central store rather than passing data along.

<iframe class="viz" src="/notes/viz/architectural-styles/shared-repository-diagram.html" title="A shared repository: components read and write one central store" loading="lazy"></iframe>

Pub/sub and event-driven architecture have their own page: Event-Driven Architecture and Pub/Sub.

## 8. Monolith

- One codebase, built and deployed as one unit; components share a process and call each other directly.
- **Pros:** simple to start, build, deploy and test end-to-end; fast in-process calls; one place to understand.
- **Cons as it grows:** cannot scale parts independently; tight coupling makes changes risky ("big ball of mud"); one tech stack; many teams contend on one codebase and release together; one bug can crash everything.
- **When it is right:** MVPs, small teams, when speed matters.

> Martin Fowler's **monolith first**: split later if and when you need to.

- A **modular monolith** (clear internal module boundaries, one deploy) keeps most of the simplicity and makes a later split easier.

:::caution[DDIA]
Microservices mainly buy **organisational** scalability (independent deploys per team), at the cost of version compatibility and network calls that can fail. Split when team coordination, independent scaling or release cadence become the bottleneck. See Decomposition and Strangler Fig.
:::

## 9. Serverless

<iframe class="viz" src="/notes/viz/architectural-styles/serverless-steps.html" title="Serverless architecture" loading="lazy"></iframe>

- The provider runs, scales and patches the servers; you deploy functions (Lambda, Cloud Functions) and use managed services.
- **Stateless** functions; state lives in databases, object storage, caches.
- **Triggers:** HTTP via API gateway, file upload, database change stream, queue message, schedule.
- **Pay per use:** per invocation and duration; nothing when idle; scales to zero and up automatically.

| | Serverless functions | Containers / servers |
| --- | --- | --- |
| Ops | Provider manages | You (or Kubernetes) manage |
| Scaling | Automatic, to zero | Autoscaling you configure |
| Cost | Cheap for spiky or low traffic | Cheaper for steady high load |
| Latency | Cold starts | Warm |
| Limits | Execution time, memory, connections | Few |
| Lock-in | High | Lower |

:::danger[Watch out for]
- Cold starts: provisioned concurrency, small packages.
- Thousands of concurrent functions overwhelming a relational database's connections: use a connection proxy or a serverless-friendly store.
- Long jobs exceeding time limits.
- Debugging without SSH: use tracing and centralised logs.
- Many moving parts: use infrastructure as code.
:::

| Good fit | Poor fit |
| --- | --- |
| Image processing on upload, webhooks, scheduled jobs, spiky APIs | Latency-critical hot paths, long-running or steady high-throughput work |

## 10. Where it shows up in interviews

- Rarely asked directly; it frames the high-level design.

:::tip[Default high-level shape]
Client → load balancer → stateless app tier → data tier.
:::

- Monolith vs microservices discussions; splitting a legacy system.
- Serverless for event-driven side tasks (thumbnails, webhook handlers).

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · What are the three views used to describe an architecture?</strong></summary>

**Answer:** Static (how code is organised into modules and layers), dynamic (runtime components and connectors) and deployment (mapping to hardware, files and teams).

</details>

<details>
<summary><strong>02 · Layers vs tiers?</strong></summary>

**Answer:** Layers separate code logically; tiers separate it physically onto different machines. Three layers in one process is one tier.

</details>

<details>
<summary><strong>03 · What is the ripple effect in a layered architecture?</strong></summary>

**Answer:** A small feature, such as one new field, needs changes in every layer (UI, business, data), because layers split by technical role rather than by feature.

</details>

<details>
<summary><strong>04 · Why validate input on both client and server?</strong></summary>

**Answer:** Client validation gives instant feedback; server validation is required because the client can be bypassed or modified.

</details>

<details>
<summary><strong>05 · How does a DHT like Chord find the node for a key?</strong></summary>

**Answer:** Keys and nodes are hashed onto a ring; each node owns the keys up to its position, and lookups follow shortcut links around the ring to reach the owner in a logarithmic number of hops.

</details>

<details>
<summary><strong>06 · Give three advantages and three disadvantages of a monolith.</strong></summary>

**Answer:** Advantages: simple to build and deploy, easy end-to-end testing, fast in-process calls. Disadvantages: cannot scale parts independently, tight coupling makes change risky, all teams share one codebase and release together.

</details>

<details>
<summary><strong>07 · What does "monolith first" mean, and why is it sensible?</strong></summary>

**Answer:** Start with a monolith (ideally modular) and split into services only when coordination, scaling or release cadence demand it, because early boundaries are often wrong and microservices add operational cost.

</details>

<details>
<summary><strong>08 · What do microservices mainly buy you according to DDIA?</strong></summary>

**Answer:** Organisational scalability: teams can deploy and evolve their services independently. Not raw performance; network calls are slower and can fail.

</details>

<details>
<summary><strong>09 · Your function-based API is cheap in testing but expensive in production. Why?</strong></summary>

**Answer:** Pay-per-invocation pricing suits spiky, low traffic. At steady high load, always-on containers or servers are cheaper than paying per call and duration.

</details>

<details>
<summary><strong>10 · Why can thousands of concurrent functions take down a relational database?</strong></summary>

**Answer:** Each instance opens its own connections, exceeding the database's connection limit. Use a connection pooler or proxy, limit concurrency, or use a store designed for many connections.

</details>

<details>
<summary><strong>11 · MVC vs MVVM in one sentence each.</strong></summary>

**Answer:** MVC: a controller handles input, updates the model and picks a view. MVVM: a view model exposes state and commands, and two-way data binding keeps the view in sync automatically.

</details>

---

**Sources:** your Architectural Styles and Strategies, Getting Started and Design Trade-offs (Serverless vs Server-Based) notes; van Steen, Distributed Systems, ch. 2; DDIA ch. 4; Building Microservices, ch. 1.
