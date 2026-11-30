---
title: Partitioning and Consistent Hashing
description: Splitting data across nodes with range, hash and consistent hashing, virtual nodes, rebalancing, choosing a partition key, hot keys, secondary indexes across partitions and request routing.
sidebar:
  order: 6
---

:::note[Key points]
- **Partitioning (sharding)** splits data across nodes so storage and write load scale beyond one machine. It is usually combined with replication.
- **Range partitioning:** good for range scans, risks hot ranges (timestamps). **Hash partitioning:** even spread, no efficient range scans.
- Never use `hash(key) % N` for nodes: changing N moves almost every key. Use **consistent hashing** (with virtual nodes) or many fixed partitions.
- Choose a **partition key** that spreads load and keeps related data and transactions on one shard. Hot keys need splitting or salting.
- **Secondary indexes:** local (by document; writes easy, reads scatter-gather) or global (by term; reads targeted, writes touch many partitions).
- **Routing:** any node forwards, a routing tier, or partition-aware clients; metadata kept in ZooKeeper/etcd or spread by gossip.
:::

## 1. Partitioning fundamentals

**Partitioning (sharding)** splits a dataset across several nodes, so storage and write load can scale beyond one machine. Each key belongs to one partition, chosen by a rule: a key range, a hash of the key, or consistent hashing. <mark>Each partition usually has replicas for availability, so partitioning and replication are combined.</mark>

### Why partition data?

> One node runs out of storage, write throughput or memory for the working set. Partitioning spreads data and load; each partition usually has replicas for availability.

<iframe class="viz" src="/notes/viz/partitioning-and-consistent-hashing/why-partition-diagram.html" title="One database split into two partitions" loading="lazy"></iframe>

**Partitioning vs sharding:** partitioning is the general idea (also within one database instance); sharding usually means across nodes for horizontal scale.

### Vertical vs horizontal partitioning

- **Vertical:** split by columns (profile fields vs large blobs, or by domain into separate databases). Good when column groups are accessed separately; joins across parts get expensive; limited scale.
- **Horizontal:** split by rows on a key. The main tool for scale; spreads writes; cross-shard queries and transactions get harder.

<iframe class="viz" src="/notes/viz/partitioning-and-consistent-hashing/vertical-split-diagram.html" title="Vertical partitioning splits a table by columns" loading="lazy"></iframe>

## 2. How data is assigned to partitions

### Range partitioning

**Key range:** contiguous ranges of keys (A to F, G to M). Range scans are efficient. Used by Bigtable, HBase.

:::caution[Catch]
Sequential keys (timestamps) send all writes to the newest range. Fix: prefix the key (sensor\_id + timestamp).
:::

<iframe class="viz" src="/notes/viz/partitioning-and-consistent-hashing/range-partitioning-diagram.html" title="Range partitioning an invoice table by customer id" loading="lazy"></iframe>

### Hash partitioning

**Hash of key:** a hash spreads keys evenly. Neighbouring keys land on different partitions, so range scans become scatter-gather.

<iframe class="viz" src="/notes/viz/partitioning-and-consistent-hashing/hash-mod-diagram.html" title="Hash partitioning: each key goes to node value mod 4" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/partitioning-and-consistent-hashing/hash-partition-flow-diagram.html" title="Hashing a key, then taking the remainder to pick a node" loading="lazy"></iframe>

### Compound keys: hash + local sort

:::tip[Compound key (Cassandra)]
Hash the first part (partition key) to choose the node, sort by the rest (clustering key) within it. Partition by conversation\_id, sort by message\_time, so "last 50 messages of this chat" is one sequential read on one node.
:::

## 3. Consistent hashing and virtual nodes

<iframe class="viz" src="/notes/viz/partitioning-and-consistent-hashing/consistent-hashing-steps.html" title="Consistent hashing, step by step" loading="lazy"></iframe>

### Why modulo hashing makes resizing expensive

:::danger[The problem with hash % N]
Going from 4 to 5 nodes changes the result for **about 80% of keys**, so nearly all data moves (or all cache entries miss at once).
:::

### The hash ring

<mark>**The ring:** hash nodes and keys onto the same circle; each key belongs to the first node clockwise.</mark>

:::note
Adding or removing a node only moves the keys between it and its neighbour: **about K/N keys**.
:::

### Virtual nodes (vnodes)

**Virtual nodes:** each physical node takes many positions on the ring.

- Evens out the ranges (with few nodes, random positions leave big gaps).
- <mark>Bigger machines get more virtual nodes.</mark>
- A new node takes a little from every node, not a lot from one neighbour; a failed node's load spreads across many.
- <mark>Does not fix a single hot key.</mark>

<iframe class="viz" src="/notes/viz/partitioning-and-consistent-hashing/uneven-ring-diagram.html" title="A hash ring where one node owns most of the range" loading="lazy"></iframe>

### Replication and real-world usage

**Replication on the ring:** a key is stored on the first N distinct physical nodes clockwise (its preference list).

Used by: Dynamo, Cassandra, Riak, Memcached client libraries (Ketama), CDN and load balancer routing, Discord.

## 4. Rebalancing a growing cluster

### Common rebalancing strategies

- **Fixed number of partitions:** create many more partitions than nodes (e.g. 1,000 for 10 nodes); move whole partitions when nodes join. Simple; the number must be chosen up front. Elasticsearch, Riak, Couchbase.
- <mark>**Dynamic partitioning:** split a partition when it grows too large, merge when small. Adapts to data; starts with one partition unless pre-split. HBase, MongoDB.</mark>
- **Proportional to nodes:** a fixed number of partitions per node (Cassandra vnodes).
- **Order of operations:** copy data to the new owner before switching routing to it.

### Operational risks

:::caution[Automatic vs manual]
Fully automatic rebalancing plus automatic failure detection can cascade: a slow node is declared dead, rebalancing adds load, more nodes look dead. Many teams keep a human in the loop.
:::

## 5. Choosing a partition key and handling hot spots

> <mark>Choose a key that spreads load across partitions while keeping data frequently read or updated together on the same partition. Think about **query patterns, cardinality, skew, and transaction boundaries**.</mark>

- **Skew:** partitioning by zip code overloads cities; a celebrity's user ID gets far more traffic.
- **Hot key fixes:** add a random suffix (0 to 99) to the hot key so writes spread over 100 partitions, and read all 100 and combine (only for known hot keys; reads get more expensive). Cache hot reads. Split hot ranges.

### Practical shard-key examples

- **Chat messages (Cassandra):** partition by `conversation_id`, then order messages using a clustering key such as `message_time`. Fetching the latest messages is local to a partition; very large conversations may require bucketing.
- **E-commerce orders:** partition by `customer_id` when customer-specific reads and transactions dominate. Sharding by a continuously increasing order date could overload the newest range.
- **Viral content:** a celebrity's post receives millions of likes per minute. Use a sharded counter (for example 100 salted buckets), then aggregate on reads or maintain an asynchronously updated total. This trades cheaper writes for more expensive reads.

## 6. Secondary indexes across partitions

| Index | Writes | Reads | Examples |
| --- | --- | --- | --- |
| Local (document-partitioned) | Touch one partition | Must ask every partition (scatter-gather, tail latency) | MongoDB, Cassandra, Elasticsearch |
| Global (term-partitioned) | May update several index partitions, usually async, so the index lags | Go to one index partition | DynamoDB global secondary indexes |

**Local (document-partitioned):** each partition indexes only its own rows.

<iframe class="viz" src="/notes/viz/partitioning-and-consistent-hashing/local-index-diagram.html" title="Local secondary index: every partition is queried" loading="lazy"></iframe>

**Global (term-partitioned):** one index for all data, itself partitioned by the indexed term.

<iframe class="viz" src="/notes/viz/partitioning-and-consistent-hashing/global-index-diagram.html" title="Global secondary index: one index partition answers the query" loading="lazy"></iframe>

## 7. Routing requests to partitions

- **Any node:** client contacts any node, which forwards if needed (Cassandra with gossip).
- **Routing tier:** a partition-aware proxy (MongoDB mongos, Vitess).
- **Partition-aware client:** talks straight to the right node (Redis Cluster, Kafka clients).
- Metadata (which partition lives where) is kept consistent by a coordination service using consensus (ZooKeeper, etcd), or spread by gossip, accepting a briefly divergent view. Diverging views route requests to nodes that do not own the key.
- **One leader per partition** (Kafka, Spanner, CockroachDB) spreads leadership load across nodes.

## 8. Costs of distributing data

- Cross-shard joins: denormalise or do them in the application.
- Cross-shard transactions: 2PC or sagas (see Consensus, Coordination and Distributed Transactions).
- Global uniqueness and auto-increment IDs: use a separate ID generator (see IDs, Clocks and Ordering).
- Distributed query optimisation: filter near the data before moving it.

### Distributed query optimisation

<iframe class="viz" src="/notes/viz/partitioning-and-consistent-hashing/distributed-query-steps.html" title="Distributed query optimisation, step by step" loading="lazy"></iframe>

## 9. Choosing an approach in system design

:::tip[Say it in the interview]
Every "we have too much data or too many writes" deep dive needs the shard key named, and why.
:::

| Requirement | Starting point | Trade-off to explain |
| --- | --- | --- |
| Efficient key-range scans | Range partitioning | Monotonically increasing keys can create hot ranges |
| Even distribution for point lookups | Hash partitioning | Range scans may need scatter-gather |
| Nodes join or leave frequently | Consistent hashing with vnodes, or many fixed partitions | Rebalancing and routing metadata |
| Customer- or conversation-centric queries | Partition by customer or conversation | Large or highly active tenants become hot |
| One key receives extreme write traffic | Sharded counter / salted key | More read fan-out and aggregation |
| Query by fields other than shard key | Local scatter-gather or global secondary index | Read fan-out vs write cost and index lag |
| Cross-shard joins or transactions | Revisit the partition key first | Coordination, latency and failure handling |

**Typical interview examples:** chat by conversation, social feed by user, e-commerce by customer or region, metrics by metric and time bucket, and caches using consistent hashing.

:::note[Decision checklist]
What is the dominant access pattern? Which partition key keeps those operations local? How is skew handled? Who routes requests? What happens during node failure or rebalancing? Which operations now cross partitions?
:::

## 10. Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · Range vs hash partitioning: main advantage and disadvantage of each.</strong></summary>

**Answer:** Range keeps neighbouring keys together for efficient range scans but risks hot ranges (e.g. timestamps). Hash spreads load evenly but range scans must ask every partition.

</details>

<details><summary><strong>02 · Why is hash(key) % N a bad way to assign keys to nodes?</strong></summary>

**Answer:** Changing N changes the result for almost every key, so nearly all data moves or all cache entries miss at once.

</details>

<details><summary><strong>03 · How does consistent hashing limit data movement?</strong></summary>

**Answer:** Keys and nodes share one hash ring and each key belongs to the next node clockwise, so adding or removing a node only affects keys in the range next to it, about K/N keys.

</details>

<details><summary><strong>04 · What problems do virtual nodes solve, and what do they not solve?</strong></summary>

**Answer:** They even out range sizes, let bigger machines take more load, and spread a joining or failing node's load across many nodes. They do not fix a single hot key.

</details>

<details><summary><strong>05 · You store chat messages in Cassandra. What partition key and clustering key would you use?</strong></summary>

**Answer:** Partition key conversation\_id (all of a chat on one node), clustering key message timestamp or a time-ordered ID, so recent messages are one sequential read.

</details>

<details><summary><strong>06 · A celebrity's post gets millions of likes per minute on one partition. What can you do?</strong></summary>

**Answer:** Salt the key with a random suffix to spread writes over many partitions and sum on read (sharded counter), cache the read value, and batch increments.

</details>

<details><summary><strong>07 · Local vs global secondary indexes: which makes reads cheaper and which makes writes cheaper?</strong></summary>

**Answer:** Global indexes make reads cheaper (one index partition) but writes may touch several partitions and lag. Local indexes keep writes on one partition but reads must scatter-gather across all.

</details>

<details><summary><strong>08 · Why can fully automatic rebalancing be dangerous?</strong></summary>

**Answer:** A slow node may be wrongly declared dead; moving its data adds load to others, which then look slow too, and the cluster can cascade into overload.

</details>

<details><summary><strong>09 · How do clients find which node holds a key?</strong></summary>

**Answer:** Ask any node and let it forward, go through a routing tier, or use a partition-aware client. The mapping is kept in a consensus store (ZooKeeper, etcd) or spread by gossip.

</details>

<details><summary><strong>10 · How should you choose a shard key for an e-commerce orders table?</strong></summary>

**Answer:** customer\_id: it spreads load across many customers and keeps a customer's orders, and most transactions, on one shard. Avoid order date (hot newest range).

</details>

---

**Sources:** your Databases (Data Partitioning, Trade-offs) and Key-value store notes; DDIA ch. 6; System Design Interview vol 1, ch. 5 (consistent hashing).
