---
title: Service Discovery and Config Externalisation
description: Service registries, registration and health checks, client-side vs server-side discovery, DNS, registry technologies and the CAP choice, and externalising configuration with one artifact per release.
sidebar:
  order: 2
---

:::note[Key points]
- Service discovery answers one question: **where is this service right now?** Instances come and go (autoscaling, containers, deploys) with new IPs, so hard-coded address lists send traffic to dead hosts and none to new ones.
- A **service registry** maps a logical name (payment-service) to the current healthy instances. Instances get in by **registration** and out by **deregistration** or failed **health checks** (heartbeat TTL or active probes).
- **Self-registration** (service carries registry code) vs **third-party registration** (a registrar or the platform does it; the Kubernetes default).
- **Client-side discovery:** client queries the registry, caches the list, picks an instance itself (Eureka + Spring Cloud LoadBalancer). No extra hop, smart routing, but a library in every language. **Server-side discovery:** client calls one stable address and a load balancer or gateway looks up and forwards (Kubernetes Services, AWS ALB). Simple, polyglot clients; extra hop and a component that must be highly available.
- The registry is critical infrastructure: cluster it (3+ nodes), let clients cache the last good list, and know whether it is **CP** (ZooKeeper, etcd, Consul) or **AP** (Eureka).
- The registry is always slightly behind reality, so pair discovery with **short timeouts, retry on another instance, and circuit breakers**. Register only when ready; deregister before shutting down.
- **Configuration externalisation:** build one artifact and inject per-environment config at deploy or run time (env vars, config files, a config service). Never bake environment config or secrets into the build.
:::

## 1. The problem

In a monolith, one part calls another inside the same process, so there is nothing to find. Split into services and three problems appear:

- **Dynamic infrastructure.** VMs, containers and Kubernetes pods do not keep fixed addresses. Autoscaling launches and terminates instances; every deploy replaces them.
- **A changing number of instances.** Several copies run at once to share load. One hard-coded address cannot spread load; a hand-maintained list goes wrong.
- **Coupling.** If every caller's config lists every provider's addresses, one service's deployment details leak into all its callers.

<iframe class="viz" src="/notes/viz/service-discovery-and-config/hardcoded-vs-registry-diagram.html" title="A hard-coded list versus a registry" loading="lazy"></iframe>

> Service discovery only answers one question: **where is it now?** Retries, auth and routing policy are separate concerns (see Sidecar and Service Mesh).

## 2. The registry

A database of **logical service name → current healthy instances**, plus metadata (version, zone, health endpoint, tags).

| Mechanism | What it does |
| --- | --- |
| Registration | Instance announces name, IP, port, metadata on start-up |
| Lookup by logical name | Callers ask for "inventory-service", never an IP; addresses can change freely |
| Deregistration | Instance removes itself on graceful shutdown |
| Health checking | Registry removes instances that stop proving they are alive |

**Self-registration vs third-party registration**

|  | Self-registration | Third-party registration |
| --- | --- | --- |
| Who writes the entry | The service, via a registry client library | A **registrar** that watches services (or the platform) |
| Benefit | Simple; nothing outside the service involved | Services carry no registry code; works for any language |
| Cost | Registry code in every service, every language | One more component to run, unless the platform already does it |
| Example | Spring Boot app with Eureka client | Kubernetes: the control plane knows which pods are running and ready, and updates Service endpoints |

**Health checks**

- **Heartbeat (self-reporting, TTL):** instance renews its lease on a timer; if no renewal arrives inside the **expiry window**, the registry removes it. Short window: dead instances vanish fast, but a merely late heartbeat drops a healthy instance. Long window: callers keep getting addresses that are already gone.
- **Active monitoring:** registry probes each instance's health endpoint. Usually requires several consecutive failures so one slow reply does not evict a healthy instance.
- Same soft-state idea as leases in Consensus, Coordination and Distributed Transactions: an entry stays only while it is renewed.

<iframe class="viz" src="/notes/viz/service-discovery-and-config/registry-lifecycle-sequence-diagram.html" title="Registry lifecycle: register, heartbeat, lookup, evict" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/service-discovery-and-config/registry-lifecycle-steps.html" title="Service registry: register, heartbeat, lookup, deregister" loading="lazy"></iframe>

:::tip
**Register only when ready, deregister before stopping.** An instance that registers while still warming up gets traffic it cannot serve. On shutdown: deregister first, drain in-flight requests, then exit.
:::

Kubernetes models this with **readiness probes** (in or out of the endpoint list) separate from **liveness probes** (restart the container).

## 3. Client-side vs server-side discovery

<iframe class="viz" src="/notes/viz/service-discovery-and-config/client-vs-server-discovery-diagram.html" title="Client-side versus server-side discovery" loading="lazy"></iframe>

|  | Client-side | Server-side |
| --- | --- | --- |
| Who looks up and balances | The client (library) | A router: load balancer, API gateway, kube-proxy |
| Network hops per request | One (direct to instance), plus occasional cached lookup | Two (client → router → instance) |
| Client complexity | Discovery library in every service and language | None; plain HTTP to one name |
| Routing control | Client can use custom logic (zone, request content, per-instance breakers) | Router decides; client cannot influence one request |
| Extra infrastructure | Just the registry | Router must be highly available and scaled, unless the platform provides it |
| Coupling | Clients coupled to the registry API; changes mean updating many clients | Clients only know a name or VIP |
| Examples | Netflix Eureka + Ribbon (older) / Spring Cloud LoadBalancer | Kubernetes Service (DNS name + virtual IP), AWS ALB/ELB, API gateways, service mesh sidecars |

<iframe class="viz" src="/notes/viz/service-discovery-and-config/discovery-modes-steps.html" title="Client-side vs server-side discovery with a failed instance" loading="lazy"></iframe>

- Server-side is the norm on Kubernetes and cloud platforms: you call http://inventory and the platform routes it.
- The two are not exclusive: client-side between internal services, an API gateway or load balancer for external traffic (see Load Balancers, Reverse Proxies and API Gateways).
- A **service mesh** is a hybrid: discovery and balancing happen client-side, but in a sidecar proxy rather than in your code.

## 4. Discovery with DNS

DNS is the oldest registry and works with everything (see Networking Basics: IP, DNS, TCP and UDP).

- **Problem: stale entries.** Records are cached by resolvers, OSes and even the JVM, so after an instance moves, callers keep the old IP until every cache's TTL expires.

:::caution
**DNS round robin** (one name, many A records) is a poor balancer: the client cannot tell which host is sick and keeps sending to it.
:::

- Building Microservices' advice: for more than one instance, point the DNS name at a **load balancer**, which takes instances in and out quickly.
- **SRV records** carry host and port. Consul serves DNS (including SRV) out of the box, so existing DNS-based clients can use it unchanged.
- Kubernetes uses DNS for discovery but resolves a Service name to a stable virtual IP, behind which endpoints change without DNS changing.

## 5. Registry technologies

| System | Model | Notes |
| --- | --- | --- |
| ZooKeeper | CP, consensus (ZAB) | Replicated tree of nodes with **watches**. Each instance holds an **ephemeral node** tied to its session; when the session times out the node disappears and watchers are told. General-purpose (leader election, config, locks); you build discovery on top |
| etcd | CP, Raft | Key-value with leases and watches; the store behind Kubernetes |
| Consul | CP for the catalog (Raft), gossip (Serf) for membership and health | HTTP API, built-in DNS with SRV, health checks, key-value config |
| Eureka | AP, peer replication | Purpose-built for discovery only; REST API and Java client; round-robin lookup; **self-preservation** mode |
| Kubernetes | Platform (etcd underneath) | Third-party registration via the control plane, DNS + virtual IPs, readiness probes |

> Building Microservices: do not write your own distributed coordination system, for the same reason you do not write your own cryptography.

## 6. Making discovery fast and reliable

**Latency**

- Clients **cache** the instance list and refresh periodically (e.g. every 30 s) or on a miss, rather than looking up on every call.
- Registry answers from memory; some clients receive pushed updates or long-poll (ZooKeeper watches, Consul blocking queries).
- Latency-critical services can preload endpoints at start-up so even the first call needs no lookup.

**Scaling the registry**

- Run a cluster (3 or 5 nodes); configure clients with several registry addresses.
- Heartbeat load grows with fleet size; tune intervals. Gossip protocols spread health traffic across peers.
- Sharding the registry by domain is rarely needed; bigger nodes usually suffice.

**Availability and the CAP choice**

|  | CP registry (ZooKeeper, etcd, Consul) | AP registry (Eureka) |
| --- | --- | --- |
| During a partition | Minority side stops answering rather than serve possibly stale data | Keeps answering with whatever it has, possibly stale |
| Failure removal | Fast and consistent (ephemeral nodes, leases) | Slower; may keep dead entries |
| Risk | Discovery unavailable in a partition | Callers get dead addresses; must retry elsewhere |

- **Eureka self-preservation:** if renewals suddenly drop across the whole fleet, Eureka stops evicting, because a network fault is likelier than hundreds of instances dying at once. Small setups may turn it off to evict faster.
- **Client caching for resilience:** if the registry is down, clients keep using the last good list; things keep working while the fleet does not change much.
- Persistence: Consul, etcd and ZooKeeper persist to disk; Eureka keeps state in memory and relies on re-registration after restart.
- Monitor the registry itself and alert when a node fails. Background: Consistency, Failure Models and CAP.

**The registry is always a little behind**

:::caution
An instance that crashed a moment ago can still be handed out until the next missed heartbeat.
:::

Mitigations:

- Shorter heartbeat intervals (faster detection, more chatter).
- **Fail fast and try another instance:** short timeouts, retry on a different instance (safe only for idempotent calls), circuit breakers per service or per instance. See Timeouts, Retries, Circuit Breakers and Bulkheads.
- Prompt health-based removal so bad instances stop being returned at all.

**Load balancing once you have the list**

| Strategy | Use when |
| --- | --- |
| Round robin | Instances of similar capacity; Spring Cloud LoadBalancer default |
| Random | Simple; balances over many requests |
| Least connections / least load | Requests vary in cost; usually server-side or mesh |
| Hash on client or key (sticky) | Session affinity or per-instance caches |
| Zone / region affinity | Prefer instances in the caller's availability zone for latency and cross-zone cost; fall back to other zones |

Metadata tags (version=v2) let callers or routers pick subsets, which canary deployments use. More on algorithms: Load Balancers, Reverse Proxies and API Gateways.

**Security**

- Only authorised services may register or deregister (mutual TLS, basic auth on Eureka, ACL tokens on Consul); otherwise a rogue instance can register itself and receive traffic.
- TLS to the registry; internal addresses are sensitive.
- Plain discovery lets anyone who can query see every service. Restrict with network segmentation, separate registries, or mesh policies on who may call whom.

## 7. Configuration externalisation

Services need some configuration: database URLs and credentials, downstream endpoints, timeouts, feature flags.

> Keep the amount that **differs between environments** to a minimum: every difference is a place where bugs appear only in one environment.

**One artifact, configuration injected**

:::danger
**Anti-pattern:** one build per environment with config baked in (customer-service-test, customer-service-prod). You test one artifact and ship a different one, builds take longer, you must know every environment at build time, and production secrets end up in source or build systems.
:::

:::tip
**Pattern:** build one immutable artifact, promote the same artifact through the pipeline, and supply config at deploy or run time.
:::

<iframe class="viz" src="/notes/viz/service-discovery-and-config/build-once-promote-diagram.html" title="Build once, promote the same artifact, inject config per environment" loading="lazy"></iframe>

**Where config comes from**

| Source | Good for | Trade-off |
| --- | --- | --- |
| Environment variables (twelve-factor style) | Simple per-environment values | Flat, read at start-up; restart to change |
| Config files mounted at deploy (Kubernetes ConfigMap) | Structured settings per environment | Usually needs a restart or reload to pick up changes |
| Config service (Spring Cloud Config, Consul KV, etcd, AWS AppConfig / Parameter Store) | Many services, central management, versioned history, live updates | Another critical dependency; cache locally and start with last known good if it is down |
| Secrets manager (Vault, AWS Secrets Manager, Kubernetes Secrets with encryption) | Passwords, API keys, certificates | Access control, audit, rotation; never in source control or images |
| Feature flag service | Runtime behaviour toggles | Flag debt; see Deployments and Zero-Downtime Migrations |

**Dynamic configuration** (changing log levels or turning features off in a running system) is powerful but makes behaviour harder to reason about, which is why Building Microservices is wary of using ZooKeeper as a general config source.

:::caution
**A bad config push is a deploy without the safety checks.** Version every change, validate before applying, roll out gradually, keep an audit trail.
:::

**Discovery and config together:** Consul, etcd and ZooKeeper provide both a registry and a key-value config store; Eureka deliberately does only discovery.

## 8. Where it shows up in interviews

:::tip[Say it in the interview]
"Services find each other through the platform's service discovery: on Kubernetes, a Service name resolves to healthy pods selected by readiness probes."
:::

- Asked to go deeper: registry, registration (self vs platform), heartbeat health checks, client-side vs server-side, and CP vs AP registry.
- Failure follow-ups: "What if the registry is down?" (clients cache the last list; registry is clustered). "What if it returns a dead instance?" (short timeout, retry another instance, circuit breaker).
- Multi-zone designs: zone-aware routing from discovery metadata.
- Deployment questions: one artifact, externalised config and secrets; tags in the registry for canaries.

:::danger[Common mistakes]
- Hard-coding hostnames; DNS round robin as a load balancer.
- Registering before ready; a single registry node; no caching.
- Long timeouts on calls to discovered instances.
- Secrets in the image or repo.
:::

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · What single question does service discovery answer, and why can't a hard-coded address list answer it?</strong></summary>

**Answer:** "Where is this service right now?" Instances change addresses and count constantly (autoscaling, deploys, crashes), so a static list sends traffic to dead hosts, ignores new ones, and couples every caller to each provider's deployment details.

</details>

<details>
<summary><strong>02 · What are the four core operations of a service registry?</strong></summary>

**Answer:** Registration (instance announces name and address), lookup by logical name, deregistration on graceful shutdown, and health checking to evict instances that stop responding.

</details>

<details>
<summary><strong>03 · Self-registration vs third-party registration: trade-offs, and which does Kubernetes use?</strong></summary>

**Answer:** Self-registration is simple but needs registry client code in every service and language. Third-party registration uses a registrar that watches services, so services carry no registry code, at the cost of another component. Kubernetes uses third-party: the control plane updates Service endpoints from pod readiness.

</details>

<details>
<summary><strong>04 · What is the trade-off in choosing the heartbeat expiry window?</strong></summary>

**Answer:** Short windows evict dead instances quickly but also evict healthy ones whose heartbeat was merely late. Long windows avoid false evictions but keep handing callers addresses that are already gone.

</details>

<details>
<summary><strong>05 · Compare client-side and server-side discovery.</strong></summary>

**Answer:** Client-side: the client queries the registry, caches the list and picks an instance; one hop and custom routing, but a library in every language and coupling to the registry. Server-side: the client calls one stable address and a router looks up and forwards; simple polyglot clients, but an extra hop and a router that must be highly available.

</details>

<details>
<summary><strong>06 · Why is DNS round robin a weak form of service discovery?</strong></summary>

**Answer:** DNS answers are cached at many layers (resolvers, OS, JVM), so changes propagate slowly, and the client cannot see which host is unhealthy, so it keeps sending to sick ones. Point DNS at a load balancer instead.

</details>

<details>
<summary><strong>07 · ZooKeeper and Eureka handle a network partition differently. How?</strong></summary>

**Answer:** ZooKeeper is CP: the minority side stops answering rather than serve stale data. Eureka is AP: it keeps answering with what it has, possibly stale, and in self-preservation mode stops evicting entries when renewals drop fleet-wide.

</details>

<details>
<summary><strong>08 · What is Eureka's self-preservation mode and why does it exist?</strong></summary>

**Answer:** When heartbeat renewals suddenly drop across many instances, Eureka stops evicting entries, because a network problem is more likely than hundreds of instances dying at once. It favours availability over freshness.

</details>

<details>
<summary><strong>09 · How does ZooKeeper detect a crashed instance?</strong></summary>

**Answer:** Each instance creates an ephemeral node tied to its session. When the session times out the node disappears automatically, and every client watching that path is notified.

</details>

<details>
<summary><strong>10 · The registry goes down. What keeps the system working?</strong></summary>

**Answer:** The registry is clustered so one node failing is survivable, clients know several registry addresses, and clients keep using their last cached instance list, which stays valid as long as the fleet does not change much.

</details>

<details>
<summary><strong>11 · The registry returns an instance that crashed two seconds ago. How do you limit the damage?</strong></summary>

**Answer:** Short timeouts so you fail fast, retry on a different instance (only if the call is idempotent), per-instance circuit breakers, and prompt health-based eviction. Shorter heartbeats help at the cost of more traffic.

</details>

<details>
<summary><strong>12 · Why register only when ready, and what is the shutdown order?</strong></summary>

**Answer:** An instance registered during start-up receives requests it cannot serve. On shutdown: deregister (or fail readiness) first, drain in-flight requests, then exit. Kubernetes separates readiness (in or out of rotation) from liveness (restart me).

</details>

<details>
<summary><strong>13 · Name four load-balancing strategies a discovery client or router might use.</strong></summary>

**Answer:** Round robin, random, least connections, hashing on a client or key for stickiness, and zone affinity (prefer instances in the caller's zone).

</details>

<details>
<summary><strong>14 · Why secure the registry, and how?</strong></summary>

**Answer:** A rogue process that can register could receive real traffic, and the registry exposes internal topology. Authenticate registration (mTLS, ACL tokens, basic auth), use TLS, and limit who can query or call what (segmentation, mesh policy).

</details>

<details>
<summary><strong>15 · Why build one artifact and inject configuration, rather than one artifact per environment?</strong></summary>

**Answer:** With per-environment builds you test one artifact and ship another, builds are slower, you must know environments at build time, and production secrets leak into source or build systems. One immutable artifact promoted through the pipeline, with config supplied at deploy or run time, means production runs exactly what was tested.

</details>

<details>
<summary><strong>16 · Where should secrets live, and what should never hold them?</strong></summary>

**Answer:** A secrets manager (Vault, AWS Secrets Manager, encrypted Kubernetes Secrets) with access control, audit and rotation. Never source control, container images or build artifacts.

</details>

<details>
<summary><strong>17 · What risks come with a central config service and dynamic config, and how do you manage them?</strong></summary>

**Answer:** It becomes a critical dependency, and live changes make behaviour harder to reason about; a bad push is an unchecked deploy. Cache config locally and start with last known good, version and validate changes, roll them out gradually, and keep an audit trail.

</details>

---

**Sources:** your microservices course lessons on the Service Discovery pattern (problem, architecture, registration and health checks, client-side vs server-side, performance considerations); Building Microservices ch. 6 (service configuration, one artifact per environment) and ch. 11 (service discovery, DNS, ZooKeeper, Consul, Eureka).
