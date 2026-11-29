---
title: Storage Engines, Indexes and Durability
description: How databases lay out data on disk, why B-trees and LSM trees trade reads against writes, what indexes cost, and how the write-ahead log makes a commit durable.
sidebar:
  order: 2
---

:::note[Key points]
- The storage engine often matters more than SQL vs NoSQL.
- **B-tree:** sorted pages updated in place. Predictable reads and range scans. Default for OLTP (Postgres, InnoDB).
- **LSM tree:** writes go to a WAL and in-memory **memtable**, flushed as immutable sorted **SSTables**, merged by **compaction**. Very fast writes; reads may check several files (Bloom filters help). Cassandra, RocksDB.
- **RUM:** read, update and memory (space) amplification trade off; you cannot minimise all three.
- Every index speeds some reads and slows every write. Clustered index = rows stored with the key; secondary index = directions to the rows.
- **Durability:** the **write-ahead log** is flushed before commit returns; data pages are written later; **checkpoints** bound recovery time. The same log powers replication and CDC.
:::

## What is it

The **storage engine** is the part of a database that decides how data is laid out on disk and in memory, and how it is read, written and recovered after a crash. There are two main families: the **B-tree** (sorted pages updated in place) and the **LSM tree** (append now, merge later). **Indexes** are extra structures that make some lookups fast, and the **write-ahead log (WAL)** is what makes a commit durable.

## How does it work

The sections below cover how data is laid out in pages, how B-trees and LSM trees read and write, how they compare, other index types, and how the WAL, buffer pool and checkpoints give durability.

## 1. How data is laid out

> Storage works in **pages** (blocks), not bytes. Structures that touch fewer pages per query are faster.

- **Heap:** rows in no particular order; selective lookups need an index (Postgres tables).
- **Hash:** a hash picks the bucket; great for equality, useless for ranges.
- **Index-organised (clustered):** rows stored in key order with the primary index (InnoDB), so range reads have locality.

**Index vocabulary**

- **Primary index** on the primary key; **secondary indexes** on other columns.
- **Clustered:** decides the physical order of rows; one per table.
- **Non-clustered:** a separate structure pointing at rows (by row ID or primary key). In InnoDB a secondary lookup finds the primary key, then looks up the clustered row, unless the index **covers** the query.
- **Composite indexes** (a, b) help queries on a, or a and b, but <mark>not b alone (leftmost prefix)</mark>.
- Every extra index slows inserts, updates and deletes and uses space.

:::tip[Memory hook]
Clustered = rows with the key; secondary = directions to the rows.
:::

**Three choices behind any storage engine**

| Choice | Option A | Option B |
| --- | --- | --- |
| Buffering | Write now | Collect in memory first |
| Mutability | Update in place | Write immutable files and merge |
| Ordering | Key order (range scans) | Arrival order (fast appends) |

## 2. B-trees

<iframe class="viz" src="/notes/viz/storage-engines-indexes-durability/btree-page-update-steps.html" title="A B-tree page update" loading="lazy"></iframe>

**Try it:** Find a key to trace a lookup; insert keys until a leaf splits.

- High-fanout pages: root → internal nodes → sorted leaves, often linked for range scans. A tree of four levels with 4 KB pages and fanout 500 can hold about 256 TB.
- **Read:** one root-to-leaf path, O(log n); upper levels usually cached.
- **Write:** find the leaf, modify the page in place, split when full. Random keys cause scattered writes.
- Needs a WAL for crash safety (a split can be half-done) and latches for concurrent access to pages.
- Used by: PostgreSQL, MySQL InnoDB, most relational indexes.

## 3. LSM trees

<iframe class="viz" src="/notes/viz/storage-engines-indexes-durability/lsm-write-read-steps.html" title="LSM tree write and read path" loading="lazy"></iframe>

**Try it:** Write → Flush → Write → Flush → Compact, then Read to see how the newest value is found.

- <mark>**Write path:** append to WAL → insert into the sorted in-memory **memtable** → when full, flush as an immutable sorted **SSTable** on disk</mark>. All sequential I/O.
- **Read path:** memtable, then SSTables newest to oldest. A **Bloom filter** per SSTable says "definitely not here" so most files are skipped. A sparse index finds the block within a file.
- **Delete:** write a **tombstone**, so older values in older files are hidden.
- **Compaction** merges SSTables, keeps the newest version of each key, drops tombstoned data. Uses background I/O.
  - **Size-tiered:** merge similar-sized files; less rewriting, more read and space amplification.
  - **Leveled:** keep levels with non-overlapping key ranges; better reads and space, more write amplification.
  - **Time-window:** for time series with TTL; whole old files are dropped.
- Used by: Cassandra, RocksDB, LevelDB, HBase, Bigtable, ScyllaDB.

> The SDI key-value store write path is exactly this: commit log → memory cache → flush to SSTable when full; reads check memory, then a Bloom filter, then SSTables.

:::tip[Memory hook]
B-tree = navigate and update pages. LSM = append now, merge later.
:::

## 4. B-tree vs LSM

|  | B-tree | LSM tree |
| --- | --- | --- |
| Reads | Predictable, one path | May check several files; Bloom filters help |
| Writes | Random page writes, splits | Sequential, buffered, very fast |
| Write amplification | Whole pages rewritten for small changes | Data rewritten repeatedly by compaction |
| Space overhead | Partly empty pages | Old versions and tombstones until compaction |
| Latency spikes | Rare | Compaction can compete with foreground I/O |
| Best for | Read-heavy OLTP, range scans, transactions | Write-heavy ingestion, time series, messages, KV |

**RUM conjecture**

- **Read amplification:** reading more than asked (several SSTables).
- **Update/write amplification:** writing more than the change (page rewrites, compaction).
- **Memory/space amplification:** storing more than live data.

> Optimising two worsens the third.

## 5. Other indexes

- **Hash index:** in-memory map from key to file offset (Bitcask). Very fast point lookups; keys must fit in RAM; no ranges.
- **Inverted index:** term → list of documents; powers full-text search (see Search).
- **Geospatial:** geohash, quadtree, R-tree; for "nearby" queries (Yelp, Uber).
- **Bloom filter:** probabilistic set; no false negatives, some false positives. Used to skip disk reads.

## 6. Durability: buffer pool, WAL and recovery

> How can a database commit before flushing every changed page? **The write-ahead log.**

```txt
UPDATE → change page in RAM (now dirty)
       → append redo record to the WAL
COMMIT → fsync the WAL records, then acknowledge
LATER  → flush dirty pages to data files
CRASH  → replay the log from the last checkpoint
```

- **Buffer pool:** caches hot pages in RAM; evicts with LRU-like policies.
- <mark>**WAL:** changes are logged before the modified pages reach disk; the log is sequential, so it is fast.</mark>
- **Checkpoint:** a recovery starting point that limits how much log must be replayed.
- <mark>**Steal / no-force:** uncommitted pages may be flushed (so undo is needed); committed pages need not be flushed immediately (so redo is needed).</mark>
- **ARIES recovery:** analysis → redo (repeat history) → undo (roll back incomplete transactions).
- Beyond recovery, the log drives **replication** (WAL shipping) and **change data capture**.

:::caution[Caveat]
Durability depends on settings. Turning off synchronous commit or fsync can lose acknowledged transactions.
:::

:::tip[Memory hook]
WAL makes the commit durable; checkpoints make recovery fast.
:::

## 7. Read-heavy vs write-heavy systems

| Read-heavy | Write-heavy |
| --- | --- |
| Cache hot data | Write-optimised engine (LSM) |
| Read replicas | Partition writes across shards |
| Denormalise and precompute (materialised views, fan-out on write) | Buffer and batch (queues, group commit) |
| The right indexes | Reduce write cost (fewer indexes, append-only events, sharded counters) |
| Read-optimised storage (B-tree; columnar for analytics) | Replication that does not wait on every replica |

:::tip[Mixed]
Separate the paths (CQRS): writes to a normalised store, reads from derived read models updated from the change stream.
:::

## Why do we use it

- **Disk works in pages, not bytes.** A structure that touches fewer pages per query is faster, so the engine decides how fast reads and writes are, often more than SQL vs NoSQL does.
- <mark>**B-trees** give predictable reads and fast range scans, because a lookup follows one root-to-leaf path.</mark>
- **LSM trees** give very fast writes, because writes are buffered in memory and written to disk sequentially in large batches instead of random in-place updates.
- <mark>**Indexes** make selected reads fast, at the price of slowing every write and using space.</mark> This is the RUM trade-off: you cannot minimise read, update and space amplification all at once.
- **The WAL** lets a database acknowledge a commit without writing every changed page first. The log is sequential, so it is fast, and it is replayed after a crash.

## When do we use it

- <mark>**B-tree:** read-heavy OLTP, range scans and transactions.</mark> This is the default.
- <mark>**LSM tree:** write-heavy ingestion, time series, messages and key-value stores, </mark>for example 500k events per second.
- **Add an index** when queries filter or sort on a column. Do not index every column, because every index is updated on every write.
- **Composite index (a, b):** use it for queries on a, or on a and b, but not b alone (leftmost prefix).
- <mark>**Read-heavy systems:** cache hot data, add read replicas, denormalise and precompute. **Write-heavy systems:** use an LSM engine, partition writes, and buffer and batch.</mark>
- **Check durability settings.** Turning off synchronous commit or fsync can lose acknowledged transactions.

## Where do we use it

- **B-tree:** PostgreSQL, MySQL InnoDB and most relational indexes.
- **LSM tree:** Cassandra, RocksDB, LevelDB, HBase, Bigtable and ScyllaDB.
- **WAL:** in almost every database. It also drives replication (WAL shipping) and change data capture.
- **Bloom filters** sit inside LSM reads to skip files that cannot contain the key.
- **Key-value store designs:** the interview write path (commit log, memory, flush to SSTable) is exactly the LSM path.

## Example

**Chat messages in Cassandra.** Each message is appended to the WAL, inserted into the in-memory memtable, and flushed to an immutable SSTable when the memtable is full, so writes are sequential and fast. Partitioning by conversation keeps a chat on one node, sorted by time. A read checks the memtable, then each SSTable's Bloom filter, and only opens files that might hold the key. Compaction later merges files and drops tombstoned data.

**Contrast with orders in Postgres.** A B-tree index on order date turns "orders this week" into a range scan over sorted leaf pages, which suits a read-heavy transactional workload. If a query filters on column b but the only index is (a, b), the engine cannot use it and falls back to a full scan.

## 8. Where it shows up in interviews

:::tip["Why Cassandra for chat messages?"]
LSM storage gives high write throughput, and partition-by-conversation keeps a chat on one node, sorted by time.
:::

- "Why is this query slow?" Missing or wrong index; composite index order; full scan.
- "How does the database not lose committed data?" WAL and fsync before acknowledging.
- Key-value store design: describe the LSM write and read paths.

## Recall questions

Try answering before expanding each question.

<details>
<summary><strong>01 · Describe the LSM write path.</strong></summary>

**Answer:** Append to the WAL for durability, insert into the in-memory sorted memtable, and when it fills, flush it to disk as an immutable sorted SSTable. Background compaction later merges SSTables.

</details>

<details>
<summary><strong>02 · Why can LSM reads be slower than B-tree reads, and what mitigates it?</strong></summary>

**Answer:** A key may be in the memtable or any of several SSTables, so a read may check many files. Bloom filters skip files that definitely lack the key, and compaction reduces the number of files.

</details>

<details>
<summary><strong>03 · Why are LSM writes fast?</strong></summary>

**Answer:** They are buffered in memory and written to disk sequentially in large batches, instead of random in-place page updates.

</details>

<details>
<summary><strong>04 · What is a tombstone and why is it needed?</strong></summary>

**Answer:** A marker recording a delete. Older SSTables (or other replicas) still hold the old value, so without a tombstone it would reappear on read or repair. Compaction removes both once safe.

</details>

<details>
<summary><strong>05 · Leveled vs size-tiered compaction: which favours reads?</strong></summary>

**Answer:** Leveled: fewer overlapping files to check and less space overhead, at the cost of more write amplification. Size-tiered writes less but reads and space suffer.

</details>

<details>
<summary><strong>06 · What is the RUM conjecture?</strong></summary>

**Answer:** Read, update and memory (space) amplification compete: an access method can optimise at most two of the three.

</details>

<details>
<summary><strong>07 · What is the difference between a clustered and a secondary index?</strong></summary>

**Answer:** A clustered index stores the rows themselves in key order (one per table). A secondary index is a separate structure that points to rows, so a lookup may need a second step unless the index covers the query.

</details>

<details>
<summary><strong>08 · Why not index every column?</strong></summary>

**Answer:** Every index must be updated on every write and takes space, so writes slow down and storage grows. Index the columns your queries actually filter and sort on.

</details>

<details>
<summary><strong>09 · How does a database acknowledge a commit without writing all changed pages to disk?</strong></summary>

**Answer:** It durably appends the change to the write-ahead log first. Pages are flushed later; after a crash the log is replayed from the last checkpoint.

</details>

<details>
<summary><strong>10 · You need to ingest 500k events per second. Which storage engine family and why?</strong></summary>

**Answer:** LSM-based (Cassandra, RocksDB-backed stores): sequential buffered writes handle very high throughput. Partition by a key that spreads writes evenly.

</details>

<details>
<summary><strong>11 · A Bloom filter says a key is present. Is it?</strong></summary>

**Answer:** Probably, but not certainly: Bloom filters can give false positives. A "not present" answer is always correct.

</details>

---

**Sources:** your Databases (introduction, storage engines, durability, RUM) and Design Trade-offs (Read-Heavy vs Write-Heavy) notes; DDIA ch. 3; System Design Interview vol 1, ch. 6 (write and read paths); Database Internals ch. 2 and 7 (via your notes).
