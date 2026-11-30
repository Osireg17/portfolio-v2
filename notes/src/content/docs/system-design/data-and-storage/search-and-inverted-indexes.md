---
title: Search and Inverted Indexes
description: Full-text search with inverted indexes, BM25 ranking, document versus term partitioning, scatter-gather and tail latency, separating indexers from searchers, and keeping the index in sync with the source of truth.
sidebar:
  order: 10
---

:::note[Key points]
- Search is a specialised read path: full-text matches, filters, sorting and relevance ranking without scanning every document.
- The core structure is the **inverted index**: term → sorted posting list of document IDs (with frequencies and positions). AND = intersect, OR = union, phrase = check positions.
- Rank with **BM25** (term frequency, rarity, document length) plus field boosts and business signals; return only the **top K**.
- Scale with **document partitioning** (each shard indexes some documents; query all shards and merge = **scatter-gather**) and replicas.
- The search index is **derived data**: keep the primary database as the source of truth and feed the index via **CDC or an outbox**, idempotently, accepting a freshness lag.
- Separate indexers from searchers when indexing load hurts query latency.
:::

## What is it

**Search** is a specialised read path: full-text matches, filters, sorting and relevance ranking without scanning every document. Its core structure is the **inverted index**, which maps each term to a sorted posting list of the documents that contain it (with frequencies and positions). The search index is **derived data**: the primary database stays the source of truth.

## How does it work

The sections below cover the components, requirements and estimates, how the inverted index is built and queried, centralised vs distributed designs, document vs term partitioning, separating indexing from searching, keeping the index in sync and operating it.

## 1. Components

<iframe class="viz" src="/notes/viz/search-and-inverted-indexes/search-pipeline-diagram.html" title="Search has three stages: crawling, indexing and searching" loading="lazy"></iframe>

- **Ingestion / crawler:** fetch public pages (web search) or consume change events from your own database (product search).
- **Indexer:** parse, tokenise, normalise, build inverted indexes.
- **Searcher:** parse the query, search the relevant shards, score, return the top results.
- Two paths: **indexing** (source change → event → indexer → searchable index) and **query** (user → coordinator → shards → merge → response).

## 2. Requirements and estimates

- **Functional:** full-text search on chosen fields, relevance ranking and pagination, filters and sorting, updates and deletes reflected, access control, a stated freshness target.
- **Non-functional:** availability, scalability, p95/p99 latency, freshness, relevance quality, cost.

:::caution[Estimation trap]
150M daily users is not 150M QPS. One search each is 150M / 86,400 ≈ **1,700 QPS average**, about 17,000 at a 10x peak. Benchmark per-node throughput rather than assuming it.
:::

## 3. The inverted index

> A database index is good at exact matches and ranges on a column; an inverted index finds words anywhere inside text.

| Term | Documents | Frequencies | Positions |
| --- | --- | --- | --- |
| elasticsearch | `[1, 2, 3]` | `[1, 1, 1]` | `[[1], [1], [1]]` |
| distributed | `[1, 3]` | `[1, 1]` | `[[4], [4]]` |
| lucene | `[2, 3]` | `[1, 1]` | `[[9], [12]]` |

<iframe class="viz" src="/notes/viz/search-and-inverted-indexes/inverted-index-steps.html" title="An inverted index, step by step" loading="lazy"></iframe>

**Analysis pipeline:** tokenise → lowercase and normalise → optionally remove stop words → stem ("running" → "run").

:::caution
Queries must go through **the same analysis** as documents, or terms never match.
:::

**Querying**

- AND intersects sorted posting lists; OR unions them; phrase queries also check positions.
- Common terms have huge lists, so score and keep only the top K.

**Ranking**

- **BM25:** rewards matches of rare terms, more occurrences (with diminishing returns), shorter documents.
- **Field boosts:** title over description.
- **Business signals:** popularity, recency, personalisation.

**Updates**

- Lucene-style engines write immutable **segments** and merge them in the background, like LSM compaction. Deletes are markers until a merge.
- <mark>New documents become searchable after a **refresh** (Elasticsearch default about 1 s), so search is near real time.</mark>

**Other search structures**

- **Tries** for prefix autocomplete (store top-k completions per node).
- **Geospatial indexes** (geohash, quadtree) for nearby search.
- **N-grams** for fuzzy and substring matching.

## 4. Centralised vs distributed

<iframe class="viz" src="/notes/viz/search-and-inverted-indexes/single-server-search-diagram.html" title="A single-server search system" loading="lazy"></iframe>

- One server is a single point of failure, overloads under heavy queries, and cannot keep a huge index in memory.
- Distributing the index adds capacity and redundancy, but network fan-out and slow shards add latency.

## 5. Distributed design

<iframe class="viz" src="/notes/viz/search-and-inverted-indexes/distributed-search-pipeline-diagram.html" title="Online searching and offline indexing around distributed storage" loading="lazy"></iframe>

**API:** GET /search?q=distributed+systems&category=education&limit=20&cursor=... returning IDs, titles or snippets in rank order, and the next cursor. Add auth, access checks, result limits, timeouts and limits on expensive queries.

**Document vs term partitioning**

<iframe class="viz" src="/notes/viz/search-and-inverted-indexes/document-vs-term-partitioning-diagram.html" title="Partition by documents versus partition by terms" loading="lazy"></iframe>

- **Document partitioning:** each shard indexes a subset of documents. A query goes to every shard; each returns its local top K; the coordinator merges into the global top N (**scatter-gather**). Simple and the usual choice (Elasticsearch, Solr).
- **Term partitioning:** each node owns some terms' full posting lists. A single-term query hits one node, but multi-term queries must combine lists from several nodes, and writes touch many nodes.

<iframe class="viz" src="/notes/viz/search-and-inverted-indexes/distributed-search-architecture-diagram.html" title="Document-partitioned search: nodes, a merger and the query path" loading="lazy"></iframe>

:::caution[Tail latency]
A scatter-gather query is as slow as its slowest shard. More shards mean more capacity but more fan-out. Mitigate with per-shard timeouts, hedged requests to another replica, and returning partial results explicitly when allowed (harvest vs yield).
:::

<iframe class="viz" src="/notes/viz/search-and-inverted-indexes/scatter-gather-steps.html" title="Scatter-gather search, step by step" loading="lazy"></iframe>

**Replication:** RF = 3 means three copies in total, spread across zones. <mark>Replicas add query capacity and failover; they do not reduce the number of shards each query must touch.</mark>

<iframe class="viz" src="/notes/viz/search-and-inverted-indexes/search-replica-placement-diagram.html" title="Replica placement across availability zones" loading="lazy"></iframe>

## 6. Separating indexing from searching

> Indexing is CPU, memory and I/O heavy and competes with queries, and rebuilding the same index on every replica wastes work.

- A dedicated **indexing pipeline** builds shard segments once and publishes versioned, immutable snapshots to durable storage.
- A **search fleet** loads the published version (keeping the previous one until the swap) and serves queries.
- Each scales independently: more indexers for backlog, more searchers for QPS. The cost is publication lag.

<iframe class="viz" src="/notes/viz/search-and-inverted-indexes/indexing-search-separation-diagram.html" title="Separate indexing nodes and searching nodes" loading="lazy"></iframe>

**Bulk rebuilds** can use MapReduce: map emits (term, doc, freq, position), shuffle groups by term, reduce builds posting lists per shard. Ongoing updates use a stream and idempotent workers instead.

<iframe class="viz" src="/notes/viz/search-and-inverted-indexes/mapreduce-index-build-diagram.html" title="Building an inverted index with MapReduce" loading="lazy"></iframe>

## 7. Keeping the index in sync

1. The app commits the change (e.g. a new video title) to the primary database.
2. CDC or a transactional outbox records an indexing event reliably. Writing the row and publishing a message separately (dual write) can lose one of them.
3. An indexer consumes the event, fetches current data, and upserts by document ID.
4. The new segment is published and becomes searchable.

- Events can arrive twice and out of order: make indexing **idempotent** and use document **versions** to ignore older events. Deletes need delete markers.
- The index is **eventually consistent** with the database. If indexing stops, search still works on older data.

:::note
The index is derived data: you can always rebuild it from the source of truth.
:::

<iframe class="viz" src="/notes/viz/search-and-inverted-indexes/index-sync-steps.html" title="Keeping a search index in sync, step by step" loading="lazy"></iframe>

## 8. Evaluation and operations

- **Availability:** replicas across zones; route around failed nodes; serve the last good index if indexing fails.
- **Scalability:** split or rebalance shards as data grows; watch hot shards.
- **Speed:** parallel shard search, top-K merge, caching popular queries (respecting freshness and access control).
- **Metrics:** p50/p95/p99 latency, errors and timeouts, per-shard load, ingestion backlog, freshness lag, zero-result rate, relevance tests.
- **Security:** never let stale ACL data expose documents to the wrong users.

## Why do we use it

- **A database index** is good at exact matches and ranges on a column. An **inverted index** finds words anywhere inside text, and a query reads only the relevant posting lists instead of every document.
- **Ranking:** BM25 rewards rare terms, repeated matches and shorter documents, plus field boosts and business signals. Only the top K are returned.
- **Scale:** document partitioning (each shard indexes some documents, queries go to all shards and merge) adds capacity, and replicas add query capacity and failover.
- **Derived data:** you can always rebuild the index from the source of truth, so a failure or a bad index is recoverable.
- **The cost:** a freshness lag, and scatter-gather tail latency (a query is as slow as its slowest shard).

## When do we use it

- **You need** full-text search, relevance ranking, filters and sorting across large amounts of text.
- **Autocomplete:** a trie with precomputed top suggestions. **Nearby search:** a geospatial index. **Fuzzy or substring matching:** n-grams.
- **Separate indexers from searchers** when indexing load hurts query latency, at the price of publication lag.
- **Do not use it as a source of truth.** It is eventually consistent, so the authoritative copy lives in the primary database.
- **Do not assume freshness is instant:** state a target (new documents are searchable after a refresh, about 1 s by default in Elasticsearch).

## Where do we use it

- **Engines:** Elasticsearch and Solr, built on Lucene, which writes immutable segments and merges them like LSM compaction. Log search uses Elasticsearch in the ELK stack.
- **Interview designs:** Twitter or Facebook post search, YouTube search, e-commerce product search, Yelp (text plus geo) and typeahead.

## Example

**Searching video titles.** A user changes a title. The app commits it to Postgres, and CDC or a transactional outbox records an indexing event reliably (a separate write and publish could lose one of them). An indexer consumes the event, fetches the current data and upserts it by document ID. The new segment is published and becomes searchable after the next refresh.

The event may arrive twice or out of order, so indexing is idempotent and uses document versions to ignore older events. A search request goes to a coordinator, which sends it to every shard. Each shard returns its local top K, and the coordinator merges them into the global top N. If one shard is slow, the whole query waits for it, which is why per-shard timeouts and hedged requests matter.

## 9. Where it shows up in interviews

- Twitter or Facebook post search, YouTube search, e-commerce product search, Yelp (text plus geo), log search (Elasticsearch in ELK).
- Typeahead / autocomplete: a trie or prefix index with precomputed top suggestions, cached heavily.

:::tip[Say it in the interview]
"Postgres is the source of truth; changes flow via CDC into Elasticsearch, sharded by document, with a freshness lag of a few seconds."
:::

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · Why is an inverted index faster than scanning documents?</strong></summary>

**Answer:** It maps each term directly to a sorted list of documents containing it, so a query reads only the relevant posting lists instead of every document.

</details>

<details><summary><strong>02 · How are AND, OR and phrase queries evaluated?</strong></summary>

**Answer:** AND intersects posting lists, OR unions them, and phrase queries also check that term positions are adjacent and in order.

</details>

<details><summary><strong>03 · What does BM25 reward?</strong></summary>

**Answer:** Matching rare terms, more occurrences of a term (with diminishing returns), and shorter documents, so a match counts for more in a short title than in a long essay.

</details>

<details><summary><strong>04 · Document vs term partitioning: why is document partitioning usually chosen?</strong></summary>

**Answer:** Each shard can answer a multi-term query over its own documents independently, and writes touch one shard. Term partitioning needs posting lists from several nodes combined for most queries.

</details>

<details><summary><strong>05 · Why can adding shards make p99 latency worse?</strong></summary>

**Answer:** Each query fans out to every shard and waits for the slowest one, so more shards means more chances of hitting a slow node.

</details>

<details><summary><strong>06 · How do you keep the search index in sync with the primary database?</strong></summary>

**Answer:** Capture changes reliably with CDC or an outbox, consume them with idempotent indexers that upsert by document ID and ignore older versions, and accept a short freshness lag.

</details>

<details><summary><strong>07 · Why separate indexers from search nodes?</strong></summary>

**Answer:** Indexing consumes CPU, memory and I/O that would slow queries, and the two workloads scale differently. Building segments once and publishing them also avoids duplicated work.

</details>

<details><summary><strong>08 · Why must the query go through the same analysis as the documents?</strong></summary>

**Answer:** If documents were lowercased and stemmed ("Running" → "run") but the query was not, the terms would never match.

</details>

<details><summary><strong>09 · Is a search index a good source of truth?</strong></summary>

**Answer:** No. It is derived, eventually consistent data; keep the authoritative copy in the primary database and rebuild the index from it when needed.

</details>

<details><summary><strong>10 · How would you implement autocomplete?</strong></summary>

**Answer:** A trie (or prefix index) where each node stores its top-k completions by popularity, rebuilt periodically from query logs, served from memory and cached at the edge.

</details>

---

**Sources:** your Distributed Search notes; DDIA ch. 3 (full-text indexes) and ch. 11 (keeping systems in sync); System Design Interview vol 1, ch. 13 (autocomplete).
