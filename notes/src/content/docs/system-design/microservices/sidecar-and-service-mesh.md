---
title: Sidecar and Service Mesh
description: The sidecar pattern, library vs sidecar, and how a service mesh uses sidecar proxies, a data plane and a control plane to give every service mTLS, retries and metrics without code changes.
sidebar:
  order: 3
---

:::note[Key points]
- A **sidecar** is a helper container deployed in the same unit (Kubernetes pod) as the main service. It takes over a **cross-cutting concern** (TLS, logging, metrics, retries, config) so the service keeps only its business job.
- Same pod: shares the **network namespace** (talk over localhost) and can share volumes. Separate: **image, process, resource limits, failure boundary**. A sidecar is a second container, not a second process in one container.
- Gains: language-agnostic, upgraded centrally without rebuilding services, per-container resource limits, fault isolation (except a proxy on the request path, whose failure takes the pod's traffic down).
- Costs: CPU and memory **per pod** (100 MB × 2,000 pods = 200 GB), an extra in-pod hop (well under a millisecond normally), two versions to keep compatible, wider attack surface, harder debugging. Start order matters: proxy first, app second.
- **Library vs sidecar:** a library is faster and cheaper but needs one build per language and every service must redeploy to upgrade. Library for one service in one language; sidecar for many services in many languages.
- A **service mesh** is sidecar proxies on every service (**data plane**, e.g. Envoy) plus a **control plane** that configures them (Istio, Linkerd). It gives discovery, load balancing, retries, timeouts, circuit breaking, **mTLS**, traffic splitting and telemetry with no code changes.
- The mesh fixes three problems of network code compiled into every service: **repetition** (one implementation per language), **drift** (one timeout change = 20 releases, some never shipped) and **slow upgrades**. It meets three requirements a shared library cannot: every language, **changeable without redeploying**, and **enforced** because the proxy sits on the network path.
- The control plane is **not on the request path**: if it dies, traffic flows on the last rules, but changes, new instances and (eventually) certificate renewals stop.
- A mesh does not fix bad service boundaries, slow services, or decide what is safe to retry. It adds two proxy hops per call and makes debugging harder (proxy-generated 503s, hidden retries, two timeouts where the shorter wins).
- A mesh pays off with many services, many languages and strict security needs; for a handful of services it is mostly operational overhead.
:::

## 1. The sidecar pattern

> Named after a motorcycle sidecar: attached, travels with it, has its own job. The main service keeps its business logic; the sidecar does the supporting work around it.

<iframe class="viz" src="/notes/viz/sidecar-and-service-mesh/sidecar-analogy-diagram.html" title="The sidecar idea" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/sidecar-and-service-mesh/pod-sidecars-diagram.html" title="One pod: app, proxy sidecar and log shipper sidecar" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/sidecar-and-service-mesh/call-through-sidecars-steps.html" title="One call through two sidecars" loading="lazy"></iframe>

**What sidecars commonly do**

| Sidecar | Job |
| --- | --- |
| Network proxy | Intercepts inbound and outbound traffic: TLS, load balancing, retries, timeouts, circuit breaking |
| Log shipper | Tails log files from a shared volume and forwards them (Fluent Bit) |
| Metrics exporter | Exposes or pushes the app's metrics in a standard format |
| Config / secrets agent | Fetches config or secrets and writes them to a shared volume; the app just reads a file (Vault Agent) |
| Auth proxy | Validates tokens before requests reach the app |

**Related container patterns** (same mechanics, named by role)

| Pattern | Role |
| --- | --- |
| Sidecar | General helper that extends the main container |
| Ambassador | Proxy for **outbound** calls: the app calls localhost, the ambassador handles discovery, retries and routing to the real backend |
| Adapter | Translates the app's **output** into a standard form (e.g. converts custom metrics to Prometheus format) |
| Init container | Runs to completion **before** the app starts (migrations, fetching certificates) |

## 2. What it fixes, and what it does not

:::caution
The sidecar pattern does **not** split an application into services. It moves cross-cutting work out of a service into a helper container.
:::

Which gives:

- **Flexibility:** change how logs are shipped by publishing a new sidecar image; the service code is not rebuilt, and the pod picks it up on its next rollout.
- **Separate resource limits:** each container gets its own CPU and memory, so a log shipper cannot starve the app and a busy app cannot starve the proxy. (A sidecar does **not** scale on its own: one more replica means one more app container and one more sidecar.)
- **Fault isolation:** a crashing log shipper does not stop the service. Exception: a proxy every request passes through; if it fails, the pod is effectively down.
- **Lower complexity:** business code no longer mixes in TLS, retries and log shipping.
- **Technology choice:** each sidecar can be written in whatever language suits it.

## 3. Library or sidecar?

|  | Shared library | Sidecar |
| --- | --- | --- |
| Call cost | In-process function call | Extra local network hop |
| Resource cost | None extra | CPU and memory per pod |
| Languages | One build per language | One build, any language |
| Upgrades | Every service rebuilds and redeploys | Upgrade the sidecar image centrally |
| Coupling | Library version baked into each service | Versioned separately from the app |
| Best for | One service, one language needs it | Many services, several languages need it |

> Building Microservices on Netflix: their shared client libraries handled discovery, failure handling and logging so every client behaved well at scale, but over time they coupled clients to servers.

- If you use libraries, keep transport concerns (discovery, retries) separate from service-specific logic, and let each service choose when to upgrade.
- Sidecars and meshes grew partly from this experience: the same behaviour without a library in every language.

## 4. Architecture details

- **One pod, several containers.** Shared network namespace (localhost) and optional shared volumes; separate images, processes and limits. Putting both processes in one container would throw away independent build, versioning, patching and limits.
- **More than one sidecar:** one for TLS, one for logs, one for metrics, one for config; each with one job, each upgraded alone.
- **Proxy sidecar:** traffic in and out is redirected through it (in Kubernetes meshes, iptables rules set up by an init container), so the app does not know it is there.
- **Shared lifecycle:** created, deployed and destroyed together, so the helper is always present.
- **Start and stop order:** if the app starts before its proxy is ready, its first calls fail; if the proxy stops first, in-flight requests fail. Kubernetes native sidecars (init containers with restartPolicy: Always) start before the app and stop after it.

## 5. Performance and other costs

| Cost | Size | How to keep it small |
| --- | --- | --- |
| Memory and CPU | Small per pod, multiplied by every replica (100 MB × 2,000 pods ≈ 200 GB) | Set requests and limits; choose lightweight proxies; count it in capacity planning |
| Latency | One in-pod hop per direction, usually well under 1 ms; more if the proxy is busy | Keep proxy config small; avoid chaining many proxies; measure tail latency |
| Versioning | App and sidecar versions must stay compatible | Version the sidecar interface; roll out sidecar upgrades gradually like any deploy |
| Shared resources | Network, disk and volumes are shared | Container-level limits and quotas |
| Security | Sidecar often needs the same permissions as the app; more attack surface | Least privilege per container; patch sidecar images promptly |
| Complexity | More moving parts; when a request fails, was it the service or the proxy? | Proxy access logs and metrics; distributed tracing |

:::tip
**Rule of thumb:** judge a sidecar by how many services and languages need the capability.
:::

## 6. Service mesh

A **service mesh** puts a proxy sidecar beside every service and manages them all centrally, so service-to-service communication gets the same behaviour everywhere without code changes.

<iframe class="viz" src="/notes/viz/sidecar-and-service-mesh/control-vs-data-plane-steps.html" title="Control plane and data plane" loading="lazy"></iframe>

**The problem it solves: network logic in every service**

Twenty services in four languages (Java, Go, Python, Node). Each needs the same non-business code: service discovery, retries, timeouts, circuit breaking, encryption, metrics and traces.

| Cost | What happens |
| --- | --- |
| Repetition | At least four implementations, each with its own bugs and defaults (Java retries 3 times, Go 5) |
| Drift | Changing one timeout from 2 s to 500 ms means 20 changes, 20 reviews, 20 releases; some ship late or never, and nobody knows which services run the new value |
| Upgrades | A security fix in the networking library is only complete when the last service rebuilds and redeploys |

> All three come from one fact: the same network logic is compiled into twenty separate deployments.

**Why a shared library is not enough**

- Teams must adopt it.
- Fixes only land when each service redeploys.
- One library per language.
- Services can pin old versions silently.
- It runs in-process, so its rules only change with a rebuild.

> A library makes the right behaviour *available*, not *true everywhere*.

**Three requirements for a real fix**

1. Applies to every service, whatever its language.
2. Changes without redeploying the services (the hardest one).
3. Enforced, not offered: a team cannot skip it by accident.

**How the mesh meets them:** the proxy is a separate process speaking the protocol services already use (HTTP, gRPC), so language does not matter; rules live in the control plane and are pushed to proxies without touching services; and the proxy sits on the network path, injected by the platform, so traffic cannot go around it.

**What the application now does:** a plain call to a name, such as http://payments/charge, with no retry, timeout or certificate code. The caller's proxy resolves the name to instances, picks one, applies the timeout and retries, ejects failing instances like a circuit breaker, encrypts the connection, and records latency and outcome. The callee's proxy terminates TLS and hands the callee a plain request.

<iframe class="viz" src="/notes/viz/sidecar-and-service-mesh/sidecar-request-diagram.html" title="A request from the Order service to the Payment service through two proxies" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/sidecar-and-service-mesh/mesh-overview-diagram.html" title="The mesh: control plane pushing config to proxies in each pod" loading="lazy"></iframe>

- **Data plane:** the proxies that carry every request (Envoy in Istio; linkerd2-proxy in Linkerd).
- **Control plane:** does not touch requests; it watches the platform's service registry, computes routing and policy, issues certificates, and pushes config to the proxies. You write a rule once ("2 s timeout on payment calls"); it translates it and sends it to the proxies that need it.

|  | Data plane | Control plane |
| --- | --- | --- |
| Job | Carries every request and applies the rules | Holds the rules and distributes them |
| On the request path | Yes | No |
| If it fails | That instance cannot send or receive traffic | Traffic keeps flowing on the last known rules; new rules and new instances stop reaching proxies; if it stays down past certificate expiry, service-to-service calls start failing |

**What a mesh gives you**

| Capability | Detail |
| --- | --- |
| Discovery and load balancing | Client-side, inside the proxy: least-request, zone-aware, per-endpoint health (see Service Discovery and Config Externalisation) |
| Resilience | Timeouts, retries with budgets, circuit breaking / outlier ejection (see Timeouts, Retries, Circuit Breakers and Bulkheads) |
| Security | Automatic **mutual TLS** between services, certificate issuing and rotation, identity per workload, authorisation policy ("only orders may call payments") |
| Traffic management | Percentage splits for canaries, header-based routing, mirroring (shadow traffic), fault injection for testing (see Deployments and Zero-Downtime Migrations) |
| Observability | Uniform request metrics (rate, errors, latency) for every hop, access logs, trace spans (apps must still propagate trace headers) (see Logging, Monitoring and Tracing) |

**<mark>mTLS in one line:</mark>** <mark>both sides present certificates, so each proves its identity and traffic is encrypted.</mark> The mesh issues short-lived certificates per workload, so "who is calling" is cryptographic, not an IP address. The two proxies do the handshake; the application never handles a key.

**Traffic shifting without a deploy:** both versions are already running; a rule sends 10% of calls to v2 and 90% to v1. Raise the share while the error rate is flat, set it back to zero if it rises. No redeploy, and no application code reads a flag.

**What the mesh can and cannot see:** every call passes a proxy on each side, so you get request count, latency, error rate and caller for every service pair with no code. It sees the call, not what happened inside it (it cannot tell you which database query was slow). Distributed tracing still needs the application to **propagate trace headers**, because only the application knows which incoming request caused which outgoing call.

**API gateway vs service mesh**

|  | API gateway | Service mesh |
| --- | --- | --- |
| Traffic | North-south: clients entering the system | East-west: service to service inside |
| Position | One central tier at the edge | A proxy beside every service |
| Typical jobs | Auth of end users, rate limiting per API key, request shaping, BFF, versioning | mTLS between services, retries, timeouts, canary splits, uniform telemetry |

Most large systems use both. See Load Balancers, Reverse Proxies and API Gateways.

**What a mesh does not solve**

- A bad service boundary: if one user action needs six calls across five services, the mesh carries six calls (it just makes that visible).
- A slow service: it adds time to every call, it never removes it.
- What is safe to retry: a retry rule on a non-idempotent charge endpoint can charge a customer twice. The proxy does exactly what you configured.

**Costs**

| Cost | Detail | Keep it small |
| --- | --- | --- |
| Two extra hops per call | Caller → its proxy → network → callee's proxy → callee. A fraction of a millisecond to a few ms per proxy; a 2 ms call may become 3 to 4 ms, a 300 ms call barely changes. Hurts chatty services with small requests most | Measure with the mesh's own latency data on real traffic, not published benchmarks |
| mTLS handshake | Once per connection, not per request, because proxies keep connections open and reuse them | Connection pooling (default) |
| Per-pod resources | A proxy in every pod (600 pods = 600 proxies); proxy CPU rises with request rate, so a default CPU limit throttles the proxy before the service | Size proxy CPU and memory per service |
| Control plane dependency | Off the request path, but outages stop config changes, announcements of new instances (a deploy during the outage can start pods no proxy knows about), and eventually certificate rotation | Run it highly available; alert on it; keep certificate lifetimes longer than plausible outages |
| Debugging | Four places to look (caller, its proxy, callee's proxy, callee). Proxies return errors the app never wrote: a 503 from the caller's own proxy when no healthy instance exists, or a breaker trip. Mesh retries make one client call appear as several server requests. App timeout and mesh timeout both apply, and the shorter wins | Teach the team to read proxy logs before the mesh carries important traffic; set each timeout and retry policy in **one** place and write down which |
| Operations | The heaviest pattern to run: a control plane to upgrade and secure; config mistakes can break traffic cluster-wide | Start with a few services; enable only the features you need |

- Worth it with many services, several languages, and requirements like zero-trust mTLS or uniform canaries. With a handful of services in one language, a library or plain platform features is simpler.
- **Sidecarless meshes** reduce per-pod cost: Istio ambient mode uses a shared per-node proxy for mTLS plus optional per-namespace proxies for HTTP features; Cilium uses eBPF in the kernel.

## 7. Where it shows up in interviews

:::tip
**Say it in the interview:** "Cross-cutting concerns like mTLS, retries, timeouts and metrics live in a sidecar proxy via a service mesh, so every service gets them without a library per language."
:::

- Security deep dives: "Service-to-service traffic uses mTLS issued by the mesh, and policy allows only checkout to call payments."
- Deployment questions: mesh traffic splitting for canaries and mirroring for shadow traffic.
- "Gateway or mesh?" North-south vs east-west; usually both.
- Follow-ups: per-pod cost at scale, extra latency, proxy as a failure point, start-up order, who owns retries.

:::danger[Common mistakes]
- Calling a sidecar a way to split a monolith.
- Claiming a sidecar scales independently.
- Ignoring per-pod cost.
- Adding a mesh to three services.
- Retries at every layer.
:::

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · What is a sidecar, and what kind of work belongs in one?</strong></summary>

**Answer:** A helper container deployed in the same unit as a service (same Kubernetes pod) that handles cross-cutting concerns every service needs: TLS, logging, metrics, retries, config fetching. The main service keeps only its business logic.

</details>

<details>
<summary><strong>02 · What do the app and sidecar share in a pod, and what stays separate?</strong></summary>

**Answer:** They share the network namespace (talk over localhost) and can share volumes. They keep separate images, processes, resource limits and failure boundaries, which is why a sidecar is a second container rather than a second process in one container.

</details>

<details>
<summary><strong>03 · Does a sidecar let you scale that function independently?</strong></summary>

**Answer:** No. It is deployed with its service, so each replica brings one app container and one sidecar. What you get is separate resource limits per container, not separate scaling.

</details>

<details>
<summary><strong>04 · A log-shipping sidecar crashes. What happens? What if the proxy sidecar crashes?</strong></summary>

**Answer:** The log shipper has its own failure boundary, so the service keeps running (logs are delayed). A proxy that all traffic passes through stops requests reaching the app, so the pod is effectively down.

</details>

<details>
<summary><strong>05 · When would you choose a shared library over a sidecar?</strong></summary>

**Answer:** When one service or one language needs the capability: a library is an in-process call with no extra container. Choose a sidecar when many services in several languages need it, because it is built once and upgraded centrally instead of rebuilt per language and redeployed by every service.

</details>

<details>
<summary><strong>06 · Why does sidecar resource use matter more than it looks?</strong></summary>

**Answer:** It is paid once per pod. 100 MB per sidecar across 2,000 pods is about 200 GB of memory, which is a real capacity decision.

</details>

<details>
<summary><strong>07 · Why does start-up order matter, and how does Kubernetes handle it?</strong></summary>

**Answer:** If the app starts before its proxy is ready, its first outbound calls fail; if the proxy stops first, in-flight requests fail. Native sidecars (init containers with restartPolicy Always) start before the app and stop after it.

</details>

<details>
<summary><strong>08 · Distinguish sidecar, ambassador and adapter.</strong></summary>

**Answer:** Sidecar is the general helper. An ambassador proxies the app's outbound calls (app calls localhost, ambassador handles discovery and retries). An adapter converts the app's output into a standard format, such as metrics into Prometheus format.

</details>

<details>
<summary><strong>09 · What are the data plane and control plane in a service mesh?</strong></summary>

**Answer:** The data plane is the set of proxies beside every service that carry all requests (e.g. Envoy). The control plane never handles requests; it watches service discovery, computes routes and policy, issues certificates and pushes config to the proxies (e.g. Istio's istiod).

</details>

<details>
<summary><strong>10 · List five things a service mesh gives you without code changes.</strong></summary>

**Answer:** Service discovery and load balancing; timeouts, retries and circuit breaking; automatic mTLS and authorisation policy; traffic splitting, mirroring and fault injection; uniform metrics, access logs and trace spans.

</details>

<details>
<summary><strong>11 · What is mTLS and why does a mesh make it practical?</strong></summary>

**Answer:** Mutual TLS: both client and server present certificates, so each proves its identity and traffic is encrypted. A mesh issues and rotates short-lived certificates per workload automatically, which is hard to do by hand across many services.

</details>

<details>
<summary><strong>12 · API gateway vs service mesh?</strong></summary>

**Answer:** A gateway handles north-south traffic at the edge (end-user auth, API-key rate limits, BFF, versioning). A mesh handles east-west service-to-service traffic (mTLS, retries, canary splits, telemetry) via a proxy beside each service. Large systems usually have both.

</details>

<details>
<summary><strong>13 · When is a service mesh not worth it?</strong></summary>

**Answer:** With a handful of services in one language and no strict service-to-service security requirement. The per-pod proxy cost, extra latency and control plane operations outweigh the benefits; a library or platform features are simpler.

</details>

<details>
<summary><strong>14 · Why can retries in both the application and the mesh be dangerous?</strong></summary>

**Answer:** Retries multiply: three app retries times three mesh retries is nine attempts per call, which amplifies load on a struggling service. Decide which layer owns retries and use retry budgets.

</details>

<details>
<summary><strong>15 · How do sidecarless meshes reduce cost?</strong></summary>

**Answer:** Instead of a proxy in every pod, they use a shared per-node proxy for mTLS and basic routing (Istio ambient), adding HTTP-level proxies only where needed, or move work into the kernel with eBPF (Cilium).

</details>

<details>
<summary><strong>16 · Name the three costs of putting network logic in every service.</strong></summary>

**Answer:** Repetition (one implementation per language, each with its own bugs and defaults), drift (a single timeout change needs a release from every team, and some never ship it), and upgrades (a library security fix is not done until the last service redeploys).

</details>

<details>
<summary><strong>17 · What three requirements must a real fix meet, and why does a shared library fail them?</strong></summary>

**Answer:** Work for every language, change without redeploying services, and be enforced rather than offered. A library needs one build per language, only changes when each service rebuilds, and can be skipped or pinned to an old version.

</details>

<details>
<summary><strong>18 · The mesh control plane goes down. What keeps working and what breaks?</strong></summary>

**Answer:** Traffic keeps flowing because the control plane is not on the request path; proxies use their last rules. Rule changes stop, newly started instances are not announced to proxies, and if the outage outlasts certificate lifetimes, service-to-service mTLS calls start failing.

</details>

<details>
<summary><strong>19 · Name three things a service mesh does not solve.</strong></summary>

**Answer:** A bad service boundary (six calls stay six calls), a slow service (it only adds latency), and deciding what is safe to retry (a retry rule on a non-idempotent charge can double-charge).

</details>

<details>
<summary><strong>20 · A caller gets a 503 but the callee logged nothing. What might have happened in a mesh?</strong></summary>

**Answer:** The caller's own proxy returned it, for example because it had no healthy instance to send to or the circuit breaker had ejected the endpoints. Check the proxy logs before treating it as an application bug.

</details>

<details>
<summary><strong>21 · The app sets a 5 s timeout and the mesh sets 2 s. Which applies, and what is the lesson?</strong></summary>

**Answer:** The shorter one, 2 s, takes effect. Set each timeout and retry policy in one place and document which place, or behaviour becomes confusing and retries multiply.

</details>

<details>
<summary><strong>22 · Why does mesh tracing still need application changes?</strong></summary>

**Answer:** The proxy sees each call but not which incoming request caused which outgoing call inside the service. The application must copy the trace headers from the incoming request onto its outgoing calls.

</details>

---

**Sources:** your microservices course lessons on the Sidecar Pattern (introduction, problem, solution, architecture, performance and special considerations) and the Service Mesh (introduction, the problem, the solution, architecture, performance implications and special considerations); Building Microservices ch. 4 (shared code and client libraries, Netflix client libraries) and ch. 9 (service-to-service authentication, client certificates). Istio, Linkerd and Kubernetes documentation concepts (native sidecars, ambient mode).
