---
title: Data Models and Choosing a Database
description: What a database gives you over a file, the relational and NoSQL data models, row vs column storage, normalising vs denormalising, and how to choose by access pattern and guarantees.
sidebar:
  order: 1
---

:::note[Key points]
- Choose a database by **access pattern and guarantees**, not by "SQL vs NoSQL" or scale alone. SQL can scale out; many NoSQL stores have transactions.
- **Relational:** tables, joins, constraints, multi-row ACID transactions. Default for data where integrity matters.
- **Key-value** (Redis, DynamoDB): lookups by key. **Document** (MongoDB): self-contained nested records. **Wide-column** (Cassandra, Bigtable): huge write volumes, queries by partition key. **Graph** (Neo4j): deep relationship traversals. **Column-oriented warehouse** (BigQuery, ClickHouse): analytics.
- **OLTP** = many small transactions (row stores). **OLAP** = big scans and aggregates (column stores). Keep analytics off the OLTP database.
- **Normalise** the source of truth; **denormalise** read paths as derived data when reads dominate and staleness is acceptable.
- One-to-many trees suit documents; many-to-one and many-to-many suit relational.
:::

## What is it

A database is software that stores data durably and lets many users and programs read and change it safely. A **data model** is the shape you give the data: tables, documents, key-value pairs, graphs or columns. Each model is built for a different kind of question, so choosing a database means matching the shape of your data and your queries to a model, then checking correctness, scale and operations.

## How does it work

The sections below cover what is inside a database, the main models (relational, the NoSQL families, row vs column storage), how relationships fit each model, normalising vs denormalising, and how to choose.

## 1. Why a database at all?

A plain file can store data, but a multi-user application would have to rebuild what a DBMS provides:

- **Transactions (ACID):** safe concurrent writes and crash recovery.
- **Indexes and a query planner:** fast lookups without scans.
- **Constraints and permissions:** valid data, controlled access.
- **Replication and partitioning:** availability and capacity (neither is automatic).

<iframe class="viz" src="/notes/viz/data-models-and-choosing-a-database/shared-file-problems-diagram.html" title="Why a database: concurrency, access rights and speed" loading="lazy"></iframe>

**Inside a DBMS**

1. Transport.
2. Query processor: parse, validate, permissions.
3. Optimiser: chooses indexes and joins from statistics (EXPLAIN shows the plan).
4. Execution engine.
5. Storage engine: access methods, buffer pool, concurrency control, WAL and recovery.

> The optimiser decides *how*; the storage engine does it.

<iframe class="viz" src="/notes/viz/data-models-and-choosing-a-database/dbms-architecture-steps.html" title="Step through a SELECT query inside a DBMS, then compare it with an UPDATE" loading="lazy"></iframe>

## 2. Relational databases

Tables of rows and columns, linked by primary and foreign keys, queried with SQL (PostgreSQL, MySQL).

- **Strengths:** joins, referential integrity, constraints, multi-row transactions, flexible ad hoc queries.
- **ACID:** atomicity (all or nothing), consistency (constraints hold), isolation (concurrent transactions do not interfere, to a chosen level), durability (committed data survives crashes).

:::caution[Two traps]
ACID's C is not CAP's C. ACID does not mean serialisable by default: PostgreSQL defaults to Read Committed, MySQL InnoDB to Repeatable Read.
:::

- **Weakness:** the **object-relational impedance mismatch**: application objects (nested, with lists) do not map neatly onto flat tables, so ORMs and translation code are needed.

<iframe class="viz" src="/notes/viz/data-models-and-choosing-a-database/nested-to-tables-diagram.html" title="One nested order split across four flat tables" loading="lazy"></iframe>

## 3. NoSQL families

> NoSQL is several data models, not one guarantee. Some offer transactions and strong consistency.

<iframe class="viz" src="/notes/viz/data-models-and-choosing-a-database/non-relational-tree-diagram.html" title="The non-relational family" loading="lazy"></iframe>

| Family | Model | Examples | Good for |
| --- | --- | --- | --- |
| Key-value | Hash table of key → opaque value | Redis, DynamoDB, Memcached | Sessions, caches, carts, lookups by ID |
| Document | JSON-like nested documents | MongoDB, Firestore | Self-contained records: catalogues, profiles, CMS |
| Wide-column | Rows by partition key, columns grouped into families, sorted within a partition | Cassandra, HBase, Bigtable | Massive write throughput, time series, messages by conversation |
| Graph | Nodes and edges | Neo4j | Social graphs, recommendations, fraud rings |
| Column-oriented (analytics) | Each column stored contiguously | BigQuery, Redshift, ClickHouse | Aggregates over billions of rows |

<iframe class="viz" src="/notes/viz/data-models-and-choosing-a-database/key-value-table-diagram.html" title="A table keyed by partition key and sort key" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/data-models-and-choosing-a-database/property-graph-diagram.html" title="A property graph: nodes and labelled edges" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/data-models-and-choosing-a-database/row-vs-column-storage-diagram.html" title="Row-oriented versus column-oriented storage" loading="lazy"></iframe>

:::caution[Do not confuse wide-column with column-oriented]
Cassandra, HBase and Bigtable store data row-wise within each column family, keyed and sorted, which suits key and range lookups. True column stores (Redshift, ClickHouse, Parquet files) store each column's values together, which suits aggregates over a few columns.
:::

**Downsides of NoSQL**

- No standard interface (harder migration).
- Weaker or no joins.
- Often eventual consistency, so invariants need care in the application.

## 4. Row vs column storage; OLTP vs OLAP

|  | Row store | Column store |
| --- | --- | --- |
| Layout | Whole records together | Each column's values together |
| Workload | OLTP: point reads and updates | OLAP: scans and aggregates |
| Advantage | Fetch a full row fast | Read only needed columns; compresses very well; vectorised |
| Cost | Analytics read unneeded fields | Rebuilding whole rows is slower |

```txt
Rows:     [1, Alice, 21] [2, Bob, 35] [3, Eva, 28]
Columns:  id=[1,2,3]  name=[Alice,Bob,Eva]  age=[21,35,28]
```

:::tip[Memory hook]
Few rows, many columns → row store. Many rows, few columns → column store.
:::

- **OLTP:** many short, low-latency transactions (update order 123). PostgreSQL, MySQL.
- **OLAP:** large scans and aggregations (revenue by region this year). BigQuery, ClickHouse, Snowflake.
- Keep heavy analytics off the OLTP database: stream changes (CDC) into a warehouse. Warehouses often use a **star schema**: a large fact table plus dimension tables.

**In-memory vs disk-based**

- **In-memory (Redis):** very low latency, but RAM is expensive and volatile unless persisted (Redis AOF/RDB; Memcached is not durable).
- **Disk-based (Postgres):** keeps hot pages in a RAM buffer pool.
- <mark>Durability is separate from where the working set lives.</mark>

## 5. Document vs relational: how relationships fit

- **One-to-many trees** (a user with positions, schools, contacts) fit a document: one read loads the tree, with good **locality**. Splitting into tables ("shredding") gives awkward schemas.
- **Many-to-one and many-to-many** (many users in one region, users and groups) fit relational: documents have weak or no joins, so the application emulates them with extra queries.
- Data becomes more interconnected over time (organisations become entities with pages; recommendations need the recommender's current photo), so join-free designs often decay.
- **Schema-on-read vs schema-on-write:** documents let old and new shapes coexist (handle in code); relational enforces a schema and needs migrations. See Deployments and Zero-Downtime Migrations.

## 6. Normalisation vs denormalisation

<iframe class="viz" src="/notes/viz/data-models-and-choosing-a-database/normalised-vs-denormalised-diagram.html" title="Normalised versus denormalised" loading="lazy"></iframe>

**Why normalise (store an ID)**

- Consistent naming, one place to update, localisation, better search.
- An ID means nothing to humans so it never has to change; anything meaningful may change, and every duplicated copy would need updating.

> DDIA: if you duplicate a value that could live in one place, the schema is not normalised.

**Why denormalise**

- Joins cost latency and are hard across shards or in document stores.
- Locality.
- Read-to-write ratio: a value read 1,000 times per update.
- Analytics star schemas.

|  | Normalised | Denormalised |
| --- | --- | --- |
| Reads | Joins or follow-up queries | Often one lookup |
| Writes | One place; small | Every copy; larger, more complex |
| Consistency | Easy | Copies drift or lag |
| New queries | Flexible | Tuned to known access patterns |
| Best for | Source of truth, integrity-critical data | Read-heavy known queries, sharded or document stores, analytics |

<iframe class="viz" src="/notes/viz/data-models-and-choosing-a-database/normalise-vs-denormalise-steps.html" title="Compare reads and a rename in a normalised and a denormalised schema" loading="lazy"></iframe>

:::tip[Denormalising safely]
- Keep a normalised system of record; treat copies as **derived data** (caches, materialised views, search indexes, counters, read models).
- Update them from a change stream (CDC or outbox), not ad hoc dual writes.
- State each copy's staleness window.
- Denormalise only where measurement shows a bottleneck.
:::

## 7. Choosing a database

| Requirement | Consider |
| --- | --- |
| Relationships, joins, invariants, money | Relational with transactions (Postgres) |
| Simple key lookups, sessions | Key-value (Redis, DynamoDB) |
| Flexible, nested, self-contained records | Document (MongoDB) |
| Very high write volume, query by partition key | Wide-column, LSM-based (Cassandra) |
| Deep graph traversals | Graph (Neo4j) |
| Analytical aggregates | Column warehouse (BigQuery, ClickHouse) |
| Full-text or geo search | Search index (Elasticsearch), fed from the primary store |
| Large files | Blob storage (S3) plus metadata in a database |

<iframe class="viz" src="/notes/viz/data-models-and-choosing-a-database/choose-database-steps.html" title="Step from each requirement to the database to consider and its trade-off" loading="lazy"></iframe>

**Then check four questions**

1. **Data model:** which queries dominate?
2. **Correctness:** what isolation and consistency are required?
3. **Scale:** throughput, size, partitioning.
4. **Operations:** latency targets, recovery, cost.

:::danger[False rules to avoid]
SQL is not inherently single-node (Spanner, CockroachDB are distributed SQL). NoSQL is not inherently eventually consistent.
:::

**Polyglot persistence** is normal: Postgres for orders, Redis for sessions, Elasticsearch for search, S3 for media, a warehouse for analytics, all kept in sync by events.

## Why do we use it

- **Over a plain file:** a database gives you transactions (safe concurrent writes and crash recovery), indexes and a query planner (fast lookups without scans), constraints and permissions, and replication and partitioning for availability and capacity.
- **Why so many models:** no single model is best at everything. Relational gives integrity and joins. Documents give locality for self-contained records. Wide-column gives huge write volume. Graph gives deep traversals. Column stores give fast analytics.
- **Why normalise the source of truth:** each fact lives in one place, so it is updated once and never drifts.
- **Why denormalise read paths:** joins cost latency and are hard across shards or in document stores, and a value read 1,000 times per update is cheaper to copy.

## When do we use it

- Relationships, invariants or money: **relational with transactions** (Postgres). This is the default unless you have a reason not to.
- Simple lookups by key, such as sessions: **key-value**. Self-contained nested records: **document**.
- Very high write volume queried by partition key: **wide-column**. Deep relationship traversals: **graph**. Large scans and aggregates: **column warehouse**.
- **Denormalise** only where measurement shows a bottleneck, reads dominate and some staleness is acceptable.
- **Move analytics off the OLTP database** as soon as reports slow down the main one.
- Not because "we need scale, so NoSQL". Choose by access pattern and the guarantees you need.

## Where do we use it

- Almost every system has several stores, kept in sync by events (**polyglot persistence**): Postgres for orders, Redis for sessions, Elasticsearch for search, S3 for media, a warehouse for analytics.
- **Derived stores** (caches, search indexes, counters, read models) hang off a normalised system of record and are fed from a change stream.
- Transactional systems (orders, ledgers) sit on row stores. Reporting and dashboards sit on column stores.

## Example

An online shop:

- **Orders and payments:** Postgres, because money needs multi-row transactions and constraints.
- **Sessions and carts:** Redis, because the access pattern is a lookup by key.
- **Product catalogue:** documents (or Postgres with JSON), because each product is a self-contained record.
- **Search:** Elasticsearch, fed from the primary store.
- **Product images:** S3, with the metadata in Postgres.
- **Analytics:** changes streamed by CDC into a warehouse such as BigQuery, so reports never slow the main database.

If a city is renamed, the normalised `regions` table needs one row updated. A denormalised copy of the name needs every row that copied it updated, with the risk of missing some. That is why copies are treated as derived data and updated from a change stream.

## 8. Where it shows up in interviews

:::tip[Say it in the interview]
"The access pattern is X and the invariant is Y, so I choose Z; the bottleneck will be W, and I would handle it with V."
:::

- Default to Postgres unless there is a reason not to (very high write volume, simple key access at huge scale, graph queries).
- Name derived stores explicitly (cache, search index, analytics) and how they are fed.

## Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · Why is "we need scale, so NoSQL" a weak answer?</strong></summary>

**Answer:** Relational databases scale with replicas and sharding, and distributed SQL exists. The choice should follow the access pattern and the guarantees needed, not scale alone.

</details>

<details><summary><strong>02 · What is the impedance mismatch?</strong></summary>

**Answer:** The awkward translation between nested application objects and flat relational tables, usually handled by an ORM or mapping code.

</details>

<details><summary><strong>03 · Cassandra is often called a column store. Why is that misleading?</strong></summary>

**Answer:** It is a wide-column store: data is stored row-wise by partition key within column families, which suits key lookups. True column stores like ClickHouse store each column separately for analytical scans.

</details>

<details><summary><strong>04 · Why are column stores fast for analytics?</strong></summary>

**Answer:** A query reads only the columns it needs, values of one type compress very well, and the CPU can process them in vectorised batches.

</details>

<details><summary><strong>05 · Which relationships fit a document model well, and which poorly?</strong></summary>

**Answer:** One-to-many trees fit well because one read loads the whole tree. Many-to-one and many-to-many fit poorly because joins are weak, so the application has to issue extra queries.

</details>

<details><summary><strong>06 · A city is renamed. Compare the work in a normalised and a denormalised schema.</strong></summary>

**Answer:** Normalised: update one row in the regions table. Denormalised: update every row that copied the name, with the risk of missing some.

</details>

<details><summary><strong>07 · How do you denormalise without copies drifting?</strong></summary>

**Answer:** Keep a normalised source of truth, treat copies as derived data, and update them from a change stream (CDC or an outbox) rather than hand-written dual writes. State how stale each copy may be.

</details>

<details><summary><strong>08 · Your product analytics queries slow down the main Postgres database. What do you do?</strong></summary>

**Answer:** Move analytics off the OLTP database: stream changes via CDC into a column-oriented warehouse and run reports there. A read replica is a short-term option.

</details>

<details><summary><strong>09 · Pick a database for: user sessions, product catalogue, chat messages, bank ledger, friend-of-friend recommendations.</strong></summary>

**Answer:** Sessions: Redis. Catalogue: document store or Postgres with JSON. Chat messages: wide-column (Cassandra) keyed by conversation. Ledger: relational with transactions. Recommendations: graph database or precomputed in a batch job.

</details>

<details><summary><strong>10 · Does ACID mean serialisable isolation?</strong></summary>

**Answer:** No. The I in ACID is a range of levels, and most databases default to weaker ones: Read Committed in Postgres, Repeatable Read in MySQL InnoDB.

</details>

---

**Sources:** your Databases (introduction, types, choosing) and Design Trade-offs (Normalization vs Denormalization) notes; DDIA ch. 2 and 3; System Design Interview vol 1, ch. 1.
