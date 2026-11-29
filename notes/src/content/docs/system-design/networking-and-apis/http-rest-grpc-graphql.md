---
title: "HTTP, REST, gRPC and GraphQL"
description: HTTP methods, status codes and versions, TLS, REST vs GraphQL vs gRPC, how RPC works, what can go wrong in one call, and idempotency keys.
sidebar:
  order: 2
---

:::note[Key points]
- HTTP is request-response and **stateless**, which is what makes horizontal scaling easy. Keep session state in a shared store or a token.
- Know which methods are **idempotent** (GET, PUT, DELETE) and which are not (POST, and PATCH not guaranteed). That decides what is safe to retry.
- **REST** is the default: resources as nouns, HTTP methods as verbs. **gRPC** for fast, typed internal calls. **GraphQL** when many clients need different shapes of data.
- An RPC looks like a local call but is not: no shared memory, high latency, and either side can fail independently.
- After a timeout the client cannot tell whether the work happened. Exactly-once is achieved in effect by at-least-once delivery plus duplicate detection (idempotency keys).
- HTTPS everywhere; terminate TLS at the load balancer; never trust identity from the request body.
:::

## 1. HTTP in brief

- **Request:** method, path, headers, optional body. **Response:** status code, headers, optional body.
- **Stateless:** each request carries its own identity (token or cookie), so any server can serve it, a failed server loses nothing, and new servers are useful immediately.

**Stateless, soft state, stateful**

| Kind | Keeps about clients | After a crash | Example |
| --- | --- | --- | --- |
| Stateless | Nothing it cannot afford to lose | Restart and carry on | Web or API server |
| Soft state | Information for a limited time, then discarded | State would have expired anyway; clients re-register | Lease, expiring subscription, cache entry |
| Stateful | Information kept until explicitly deleted | Must rebuild before serving correctly | Lock registry, WebSocket connection map |

> When the server keeps no state, the client carries it (a cookie or signed token). Stateful designs exist because they are faster; the price is recovery.

**Methods**

| Method | Purpose | Idempotent |
| --- | --- | --- |
| GET | Read | Yes |
| POST | Create or trigger an action | No, unless you add an idempotency key |
| PUT | Replace in full | Yes |
| PATCH | Partial update | Not guaranteed |
| DELETE | Remove | Yes |

:::tip
**Idempotent** means doing it twice leaves the same state as doing it once. That decides what is safe to retry.
:::

**Status codes worth knowing**

| Code | Meaning | Note |
| --- | --- | --- |
| 200 / 201 / 204 | OK / Created / No Content | 201 after a create |
| 202 | Accepted | Work queued; return a job ID |
| 301 / 302 | Moved permanently / temporarily | 301 cached by browsers, 302 not (URL shortener choice) |
| 304 | Not Modified | Conditional request; use cached copy |
| 400 | Bad request | Do not retry |
| 401 / 403 | Unauthenticated / Forbidden | Who are you? vs no |
| 404 / 409 | Not found / Conflict | 409 for duplicates or version mismatch |
| 429 | Too many requests | Retry after a delay |
| 500 / 502 / 503 / 504 | Server, bad gateway, unavailable, gateway timeout | 5xx gateway errors are usually transient and retryable |

:::note[Headers]
Headers let HTTP evolve without breaking old clients (content negotiation is the classic example). Common in designs: Authorisation, Content-Type, Cache-Control, Cookie, Accept-Encoding, ETag, Idempotency-Key.
:::

**Versions**

| Version | Transport | What changed |
| --- | --- | --- |
| HTTP/1.1 | TCP | Keep-alive, but one request at a time per connection; browsers open about six per host |
| HTTP/2 | TCP | Binary framing, many streams on one connection, header compression; still TCP head-of-line blocking |
| HTTP/3 | QUIC over UDP | Independent streams, faster setup, survives network changes |

## 2. HTTPS and TLS

TLS gives three things:

- **Encryption:** no one can read it.
- **Authentication:** the certificate proves the server's identity.
- **Integrity:** tampering is detected.
- Every public endpoint uses HTTPS.
- **TLS termination** usually happens at the load balancer or CDN; behind it traffic is plain HTTP on the private network, or re-encrypted if required (mTLS in a service mesh).

:::caution
**Encrypted is not trusted.** Never take a user ID from the request body; derive identity from the authenticated token.
:::

*Diagram: the client talks HTTPS (encrypted) to a load balancer or CDN, where TLS terminates. From there plain HTTP on the private network reaches two app servers.*

**TLS 1.3 handshake (one round trip)**

1. Client hello with a fresh Diffie-Hellman public value.
2. Server hello with its own; both compute the same secret without sending it.
3. Server sends its certificate (encrypted), signed by a CA the client trusts.
4. Both derive session keys.

## 3. REST

Model the system as **resources** (nouns) and use HTTP methods as verbs. Resources usually map to the core entities.

```txt
GET    /users/{id}            -> User
POST   /users                 -> User        (server assigns the id)
PUT    /users/{id}            -> User
GET    /users/{id}/posts      -> [Post]      (nested resource)
PATCH  /games/{id}  {"status": "started"}   (not POST /startGame)
```

- <mark>Endpoints named updateUser or startGame are RPC wearing REST clothing.</mark>
- JSON is verbose but serialisation is rarely the bottleneck.
- Responses are cacheable with standard HTTP caching.
- Weakness: **over-fetching** (bloated responses) and **under-fetching** (several calls to build one screen).

## 4. GraphQL

One endpoint; the client sends a query naming exactly the fields it wants.

*Comparison: with REST and under-fetching, a client makes three round trips, `GET /users`, then `GET /users/1/profile`, then `GET /users/1/groups`. With GraphQL it sends one query for users with their profile and groups and gets back exactly that shape in one round trip.*

- Solves over- and under-fetching.
- Costs: resolver complexity, N+1 query risk, harder caching and rate limiting (one URL, varying cost).

:::note
Best fit: many client types with different needs, or fast-changing front ends. In interviews it usually gets in the way unless flexibility is the stated problem.
:::

## 5. gRPC and RPC

gRPC is an RPC framework on HTTP/2 with Protocol Buffers.

```proto
message GetUserRequest { string id = 1; }
message User { string id = 1; string name = 2; }

service UserService {
  rpc GetUser (GetUserRequest) returns (User);
}
```

- The schema (IDL) is compiled into client and server stubs in many languages, so type errors surface at build time.
- Binary encoding is small and fast to parse. Supports streaming, deadlines and client-side load balancing.
- Browsers cannot call it natively; weak for public APIs.

:::tip[Rule of thumb]
REST at the public edge, gRPC between internal services where throughput matters. REST everywhere is a fine starting point.
:::

*Diagram: mobile and web clients and partners call an API gateway over REST over HTTPS. The gateway calls the order service, which calls the user, inventory and payment services over gRPC.*

**How RPC works**

1. The client stub has the same signature as the real procedure.
2. It **marshals** the arguments into a machine-independent message, sends it and blocks.
3. The server stub unmarshals, calls the real procedure locally and marshals the result back.

<iframe class="viz" src="/notes/viz/http-rest-grpc-graphql/rpc-stubs-steps.html" title="How an RPC call works" loading="lazy"></iframe>

*Interactive: client code calls getUser(42); the client stub marshals the arguments and sends a request message over the network; the server stub unmarshals it and calls the real getUser locally; the result returns the same way. The last step marks the network hop as the part that makes it never really local.*

**Why a remote call is never really local**

| Difference | Consequence |
| --- | --- |
| No shared memory | Pointers mean nothing; data must be copied |
| Different machines | Data converted to a neutral format every call |
| A network in between | Orders of magnitude slower; many small calls in a loop are ruinous |
| Independent failure | Either side can crash and the caller may not know if the work happened |

> <mark>Building Microservices: make remote calls look remote, so callers think about latency and failure.</mark>

**Variants**

| Variant | Caller waits for |
| --- | --- |
| Synchronous | The result |
| Asynchronous | Acceptance only |
| Deferred synchronous | Acceptance now, result later by callback or polling (202 Accepted + status endpoint, or a webhook) |
| One-way | Nothing (fire and forget) |
| Multicast | First, majority or all of many servers |

Real uses: Google (gRPC), Facebook (Thrift), Uber (internal RPC for matching and location).

## 6. What can go wrong in one call

| Failure | Client sees | What to do |
| --- | --- | --- |
| Cannot locate server | Immediate error | Report it |
| Request lost | Timeout | Resend; safe |
| Server crashes after receiving | Timeout | Depends whether the work happened; unknowable |
| Reply lost | Timeout | Work done; resending repeats it unless deduplicated |
| Client crashes | Nothing | Server does orphaned work |

> Three different failures look the same: a timer ran out.

- **At-least-once:** retry until a reply. Duplicates possible.
- **At-most-once:** give up on timeout. Work may be lost.
- **Exactly-once:** cannot be guaranteed in general, because a crash can fall between doing the work and reporting it.

:::tip
**Exactly-once in effect = at-least-once delivery + idempotent handling.** Idempotent operations where possible; otherwise a unique request ID (idempotency key) that the server remembers and answers with the stored result.
:::

<iframe class="viz" src="/notes/viz/http-rest-grpc-graphql/retry-idempotency-steps.html" title="Timeouts, retries and idempotency keys" loading="lazy"></iframe>

*Interactive: a client asks a server to charge a card $50. If the request is lost, a retry is safe. If the reply is lost, the card was already charged, and a blind retry charges twice. With an idempotency key the server recognises the repeat and returns the stored result, so the card is charged once. A last step lets you choose which message is lost and whether to send a key.*

- **Orphans** (work for a crashed client): send a deadline with each request so abandoned work stops itself, and use epoch numbers so stale replies are discarded.

## 7. Choosing

|  | REST | GraphQL | gRPC |
| --- | --- | --- | --- |
| Shape | Resources and verbs | Client-defined queries | Typed procedure calls |
| Format | JSON | JSON | Protocol Buffers |
| Strength | Simple, universal, cacheable | Flexible reads | Fast, typed, streaming |
| Weakness | Over/under-fetching | Server complexity, caching | No native browser support |
| Use for | Public APIs, the default | Varied, fast-changing clients | Internal microservices |

## 8. Where it shows up in interviews

- The API step: one endpoint per functional requirement, REST by default, correct methods and status codes.
- Mention gRPC for internal hot paths only if serialisation or latency matters.

:::tip[Say it in the interview]
"The user ID comes from the auth token, not the request body."
:::

:::danger[Common mistakes]
- POST for everything.
- 200 with an error body.
- Verbs in paths.
- GraphQL or gRPC with no requirement for them.
- Trusting client-supplied IDs because the connection is HTTPS.
:::

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · Why does statelessness make horizontal scaling easy?</strong></summary>

**Answer:** Any server can handle any request, a crashed server loses nothing, and new servers are useful immediately, so a load balancer can spread requests freely.

</details>

<details>
<summary><strong>02 · Which HTTP methods are idempotent, and why does it matter?</strong></summary>

**Answer:** GET, PUT and DELETE (and HEAD, OPTIONS). POST is not, and PATCH is not guaranteed. Idempotent requests are safe to retry after a timeout; non-idempotent ones need an idempotency key.

</details>

<details>
<summary><strong>03 · What is the difference between 401 and 403?</strong></summary>

**Answer:** 401: the server does not know who you are (missing or invalid credentials). 403: it knows who you are and you are not allowed.

</details>

<details>
<summary><strong>04 · A URL shortener: 301 or 302, and why?</strong></summary>

**Answer:** 301 is cached by browsers, cutting server load but losing click analytics. 302 sends every click through your servers, so you can count them. Choose by whether analytics matter.

</details>

<details>
<summary><strong>05 · What are over-fetching and under-fetching, and which API style addresses them?</strong></summary>

**Answer:** Over-fetching returns more fields than needed; under-fetching needs several calls to build one screen. GraphQL lets the client request exactly the shape it needs in one call.

</details>

<details>
<summary><strong>06 · Why use gRPC internally but REST publicly?</strong></summary>

**Answer:** gRPC is faster, typed and supports streaming, which suits service-to-service calls. Browsers cannot call it natively and third-party tooling is weaker, so REST is better at the public edge.

</details>

<details>
<summary><strong>07 · What do client and server stubs do in RPC?</strong></summary>

**Answer:** The client stub looks like the real procedure but marshals the arguments into a message and sends it. The server stub unmarshals, calls the real procedure locally and marshals the result back.

</details>

<details>
<summary><strong>08 · A client calls "charge card" and times out. Why can it not simply retry, and what fixes it?</strong></summary>

**Answer:** The request may have been lost, or the charge may have happened and only the reply was lost; the client cannot tell. Retrying could charge twice. Send a unique idempotency key so the server returns the stored result for repeats.

</details>

<details>
<summary><strong>09 · Why can exactly-once delivery not be guaranteed?</strong></summary>

**Answer:** The server must both do the work and report it, and a crash can fall between the two. After recovery nobody knows which side the crash was on. You approximate it with at-least-once plus deduplication.

</details>

<details>
<summary><strong>10 · Where does TLS usually terminate, and what must you still not trust?</strong></summary>

**Answer:** At the load balancer or CDN. TLS protects data in transit, but the request content is still untrusted: derive identity from the token and validate everything server-side.

</details>

<details>
<summary><strong>11 · What is deferred synchronous RPC, and give a familiar HTTP example.</strong></summary>

**Answer:** The server accepts the request immediately and the result arrives later. Returning 202 Accepted with a job ID and a status endpoint, or calling back via a webhook.

</details>

<details>
<summary><strong>12 · What did HTTP/2 fix over HTTP/1.1, and what did HTTP/3 fix over HTTP/2?</strong></summary>

**Answer:** HTTP/2 multiplexed many requests over one connection. HTTP/3 moved to QUIC so a lost packet only stalls its own stream rather than the whole TCP connection.

</details>

---

**Sources:** your Networking Essentials (sections 2 and 5) and Introduction (RPC) notes; Design Trade-offs (REST vs RPC); Building Microservices, ch. 4; van Steen, Distributed Systems, ch. 3 and 4; DDIA ch. 4 (dataflow through services).
