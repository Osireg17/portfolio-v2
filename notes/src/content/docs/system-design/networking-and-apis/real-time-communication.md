---
title: "Real-Time Communication: Polling, SSE, WebSockets and Webhooks"
description: The push ladder from polling to WebRTC, how SSE and WebSockets work and what they cost, presence, webhook duties and limits, and a quick picker.
sidebar:
  order: 4
---

:::note[Key points]
- HTTP only lets the client ask. To push, climb the ladder and stop at the first rung that meets the requirement: **polling → long polling → SSE → WebSocket → WebRTC**.
- <mark>**SSE** is one-way server to client over plain HTTP. Good for feeds, notifications, live prices, streaming tokens.</mark>
- **WebSocket** is two-way and persistent. Needed for chat, collaboration, games. The cost is stateful servers: you must know which server holds which user.
- **WebRTC** is peer-to-peer over UDP, for audio and video calls only.
- **Webhooks** are server-to-server push: the provider POSTs to your URL. Receivers must verify signatures, respond fast, and be idempotent.
- Split the system by state: only the real-time path needs persistent connections.
:::

## 1. The ladder

| Option | Direction | How | Good for | Cost |
| --- | --- | --- | --- | --- |
| Polling | Client pull | Ask every few seconds | Updates that can lag | Wasted requests; lag up to one interval |
| Long polling | Client pull | Server holds the request until there is news | Infrequent events, plain HTTP infra | A held connection per client; reconnect after each event |
| SSE | Server to client | One long HTTP response streamed as events | Feeds, notifications, prices, LLM tokens | One-way; some proxies buffer or cut it |
| WebSocket | Both ways | HTTP upgrade, then full-duplex channel | Chat, collaboration, multiplayer | Stateful servers, connection routing |
| WebRTC | Peer to peer | Direct UDP between clients | Audio and video calls | Complex setup; NAT traversal |
| Webhook | Server to server | Provider POSTs to your callback URL | Payments, Git, shipping events | Delivery, security and replay are on you |

<iframe class="viz" src="/notes/viz/real-time-communication/push-options-steps.html" title="Polling, long polling, SSE and WebSocket delivering one event" loading="lazy"></iframe>

*Interactive: a timeline of 0 to 20 seconds with one server event at 12 s. Polling every 5 s asks at 5, 10 and 15 s, so 3 requests (2 empty) and the client learns at 15 s, a 3 s lag. Long polling holds one request and answers at 12 s, then the client asks again: 2 requests, near-zero lag. SSE keeps one response open and streams the event at 12 s: 1 request. A WebSocket upgrades once, then pushes the event and can also carry client messages. The last step lets you move the event time and change the polling interval to see polling cost and lag change.*

*Diagram (text version): polling is "anything new?" / "no", repeated, until "yes, event 1". Long polling is "anything new?", the server holds it, then "event 2", and the client asks again. SSE is "open event stream", then event 3 and event 4 arrive on the same response. WebSocket is an HTTP upgrade request, a 101 Switching Protocols reply, then messages both ways.*

## 2. Polling and long polling

**Polling**

- Simple, stateless, works everywhere.
- Most answers are "no", and lag is up to one interval.
- <mark>Shortening the interval multiplies the waste.</mark>

**Long polling:** the server holds the request open until something arrives or a timeout, then the client asks again. SDI vol 1 lists three drawbacks for chat:

1. Sender and receiver may be on different servers, so the server receiving a message may not hold the recipient's pending request.
2. The server cannot easily tell a client has disconnected.
3. Quiet users still reconnect after every timeout.

:::tip[When long polling is the right call]
SDI's file-sync design (Google Drive) uses long polling for change notifications because they are one-way and infrequent. WebSockets would add cost for no benefit.
:::

## 3. Server-Sent Events

- <mark>A normal HTTP response that never finishes; the server writes one event at a time.</mark>
- The browser reconnects automatically and sends the last event ID it saw, so the server must be able to replay missed events.
- Works with ordinary load balancers and auth.
- Limits: one-way only; idle connections get cut by intermediaries; some proxies buffer the stream; HTTP/1.1 limits a browser to about six connections per domain.
- Example: show every bidder the current highest bid in an auction.

## 4. WebSockets

- Starts as HTTP and upgrades to a persistent, two-way connection on the same TCP connection. Uses ports 80/443 so it passes most firewalls, and can reuse session cookies for auth.
- Defines no message format; design your own (JSON with a type field) and present that as the API.
- After the handshake it is just a TCP connection: efficient, but uses little of HTTP and nothing of REST (Building Microservices).

> **The hard part is server state.** Each socket lives on one server.

So you need:

- a connection registry or pub/sub layer to find which server holds a user,
- heartbeats to detect dead clients,
- a plan for deploys that drop every connection (reconnect with backoff and jitter to avoid a storm),
- load balancers that support long-lived connections (often L4).

:::danger[Use only when the requirement is high-frequency, persistent and two-way]
Proposing WebSockets without justification loses points.
:::

*Diagram: User A and User B each hold a WebSocket to an L4 load balancer. The balancer routes A to WS server 1 (holds A's socket) and B to WS server 2 (holds B's socket). Server 1 publishes the message for B to a pub-sub layer or connection registry, which delivers it to the server holding B.*

:::tip[Split the system by state]
Sign-up, login and profile stay stateless HTTP. Only chat and presence need stateful connection servers.
:::

## 5. Presence: a worked example

- Marking a user offline the moment the connection drops makes the indicator flicker (tunnels, network handovers).
- Use a **heartbeat**: the client pings every few seconds; mark offline only after no heartbeat for a threshold. <mark>SDI uses 5 s pings and a 30 s cutoff.</mark>
- Fan status changes out through pub/sub channels per friend pair. For huge groups (100k members) that is 100k events per change, so fetch status only when a user opens the group.

## 6. WebRTC

- The only option that uses UDP and connects clients directly.
- Most devices sit behind NAT, so setup needs:
  1. a **signalling server** so peers find each other,
  2. a **STUN** server to learn each peer's public address and port,
  3. exchange of those details via signalling,
  4. a direct connection attempt, falling back to a **TURN** relay.
- Use for audio and video calls. Collaborative editors still need a central server, so WebSockets are the practical choice there.

*Diagram: Peer A and Peer B both join the call via the signalling server. Each asks the STUN server for its public address and gets back its public IP and port. Each sends its connection details through the signalling server to the other. Then A sends direct media to B over UDP; if the direct path fails, the media is relayed through TURN.*

## 7. Webhooks

> The consumer registers a callback URL; when an event happens, the provider POSTs to it. Replaces polling a third party's API.

| Provider duties | Receiver duties |
| --- | --- |
| Retries with exponential backoff | Verify the signature |
| A unique event ID per delivery | Return 2xx quickly; do the work asynchronously (queue it) |
| Signed payloads (HMAC) | Be **idempotent**: the same event can arrive twice |
| Delivery log or dead-letter queue | Tolerate out-of-order delivery: check versions, or fetch current state |
| A way to replay or fetch missed events | |

<iframe class="viz" src="/notes/viz/real-time-communication/webhook-steps.html" title="Webhook delivery, retries and signature check" loading="lazy"></iframe>

*Interactive: a provider POSTs a signed event (evt_42) to a receiver. The receiver verifies the HMAC, queues the work and returns 200. If the receiver is down the provider retries with exponential backoff. If a retry arrives after the work was done, the receiver recognises the event ID and returns 200 without repeating the work. A request with a bad signature gets 401. The last step lets you toggle a forged signature and a downed receiver and press Send event repeatedly.*

:::caution[Limits]
The receiver needs a publicly reachable endpoint, so webhooks cannot reach browsers or phones. No ordering guarantee. Long outages need a replay or polling fallback.
:::

## 8. Side by side

|  | Polling | Long polling | WebSocket | Webhook |
| --- | --- | --- | --- | --- |
| Initiator | Client, repeatedly | Client, held by server | Client opens; either side sends | Provider server |
| Latency | Up to one interval | Near real time | Real time | Near real time |
| Server cost | Many empty requests | Held connections, reconnect churn | Persistent connections, stateful servers | One HTTP call per event |
| Receiver | Anything | Browser, app | Browser, app | Server with public endpoint |
| Weak point | Waste and lag | Routing, disconnect detection | Scaling, reconnect storms | Delivery guarantees and security |

## 9. Quick picker

Ask the questions in order and stop at the first answer.

| Question | Yes | No |
| --- | --- | --- |
| 1. Is the receiver another server? | Webhook | Go to 2 |
| 2. Does the server need to push? | Go to 3 | Plain HTTP request-response |
| 3. Does the client also send frequently? | Go to 4 | SSE or long polling |
| 4. Audio or video between users? | WebRTC | WebSocket |

## 10. Where it shows up in interviews

- **Chat / WhatsApp:** WebSockets for messages, HTTP for everything else, connection registry plus pub/sub, heartbeats for presence.
- **Live comments, scores, auctions, notifications:** SSE.
- **Google Drive sync:** long polling.
- **Ride-hailing driver locations:** WebSocket or frequent HTTP pings; justify by update rate.
- **Payment providers, GitHub, Stripe integrations:** webhooks with idempotent receivers.

:::tip[Say it in the interview]
"The client only receives updates here, so SSE is enough; I do not need the operational cost of WebSockets."
:::

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · Order the push options from simplest to most complex, and say what each adds.</strong></summary>

**Answer:** Polling (periodic asks), long polling (server holds the request until news), SSE (one-way stream on one response), WebSocket (persistent two-way channel), WebRTC (direct peer-to-peer over UDP).

</details>

<details>
<summary><strong>02 · Why does the Google Drive design in SDI use long polling instead of WebSockets?</strong></summary>

**Answer:** Notifications are one-way and infrequent, so a persistent two-way connection adds cost without benefit.

</details>

<details>
<summary><strong>03 · A live sports score page needs updates every few seconds. What do you choose and why?</strong></summary>

**Answer:** SSE: one-way, works over normal HTTP and load balancers, and the browser reconnects automatically with the last event ID.

</details>

<details>
<summary><strong>04 · User A and user B are connected to different WebSocket servers. How does A's message reach B?</strong></summary>

**Answer:** A's server publishes the message to a pub/sub layer or looks up B's server in a connection registry, and B's server pushes it down B's socket.

</details>

<details>
<summary><strong>05 · What operational problems come with WebSockets?</strong></summary>

**Answer:** Stateful servers, routing messages to the right server, detecting dead connections with heartbeats, load balancers that hold long connections, and reconnect storms when a deploy drops every connection.

</details>

<details>
<summary><strong>06 · How do you stop the online indicator flickering when a user's connection blips?</strong></summary>

**Answer:** Use heartbeats and only mark the user offline after no heartbeat for a threshold, such as 30 seconds.

</details>

<details>
<summary><strong>07 · What are STUN, TURN and the signalling server for in WebRTC?</strong></summary>

**Answer:** Signalling lets peers find each other and exchange connection details. STUN tells each peer its public address from behind NAT. TURN relays the media when a direct connection cannot be made.

</details>

<details>
<summary><strong>08 · You receive payment webhooks. List four things your endpoint must do.</strong></summary>

**Answer:** Verify the HMAC signature, return 2xx quickly and queue the work, deduplicate by event ID (idempotent handling), and tolerate out-of-order events by checking versions or fetching current state.

</details>

<details>
<summary><strong>09 · Why can a webhook not be used to notify a mobile app directly?</strong></summary>

**Answer:** The receiver needs a publicly reachable HTTP endpoint, and phones and browsers sit behind NAT with no inbound endpoint. Use push notifications, SSE or WebSockets instead.

</details>

<details>
<summary><strong>10 · Why should a chat app not use WebSockets for everything?</strong></summary>

**Answer:** Most features (login, profile, history) are ordinary request-response and scale easily as stateless HTTP. Only the real-time path needs stateful connection servers.

</details>

---

**Sources:** your Networking Essentials (section 2) and Design Trade-offs (Polling vs Long-Polling vs WebSockets vs Webhooks) notes; System Design Interview vol 1, ch. 12 and 15; Building Microservices, ch. 4.
