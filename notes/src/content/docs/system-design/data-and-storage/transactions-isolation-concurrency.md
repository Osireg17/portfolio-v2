---
title: "Transactions, Isolation and Concurrency Control"
description: ACID, the concurrency anomalies, isolation levels, the mechanisms that enforce them (locks, MVCC, optimistic checks) and how to choose a fix.
sidebar:
  order: 3
---

:::note[Key points]
- A transaction groups reads and writes into one unit: it commits fully or aborts fully, so the application can safely retry.
- **ACID:** atomicity (really "abortability"), consistency (application invariants), isolation (concurrent transactions do not interfere, to a chosen degree), durability (committed data survives).
- Start with the **invariant**, name the **anomaly** that could break it, then pick the **cheapest mechanism** that prevents it.
- Anomalies: dirty read, non-repeatable read, phantom, **lost update**, **write skew**.
- Tools: atomic conditional updates, optimistic version checks, row locks (SELECT FOR UPDATE), serialisable isolation, constraints.
- **MVCC + snapshot isolation is not serialisable**: it still allows write skew.
- 2PL (two-phase locking) is concurrency control; 2PC (two-phase commit) is distributed atomic commit. Do not confuse them.
:::

## 1. Transactions and ACID

A **transaction** groups several reads and writes into one unit that either commits fully or aborts fully. **Isolation** decides how much concurrent transactions can see of each other. **Concurrency control** (locks, MVCC, optimistic checks) is the mechanism that enforces it.

### ACID properties

- **Atomicity:** if anything fails midway, everything is undone, so the client can retry without leaving half-written state. "Abortability" is the better word.
- **Consistency:** the application's invariants hold (debits equal credits). It is the application's job; the database helps with constraints. A buggy transaction can still break it.
- **Isolation:** concurrent transactions behave as if run one at a time (serialisable) or to a weaker defined level.
- **Durability:** committed data is not lost, given the configured guarantees (WAL, replication).

**BASE** (basically available, soft state, eventually consistent) is vaguer: it mostly means "not ACID".

> DDIA: "transactions do not scale" is a myth. The real trade-offs are latency, contention and cross-partition coordination.

**Single-object vs multi-object**

- Almost every store makes single-object writes atomic (a compare-and-set or an increment).
- Multi-object transactions (several rows, tables or documents) are what need full transaction support.

## 2. Concurrency anomalies

### Interactive anomaly visualiser

Step through each anomaly as two interleaved transactions, then use the last step to pick an isolation level and see which anomalies it prevents.

| Anomaly | What goes wrong | Prevent with |
| --- | --- | --- |
| Dirty read | T1 reads T2's uncommitted change; T2 rolls back | Read Committed or stronger |
| Dirty write | T1 overwrites T2's uncommitted write | Row locks held until commit (all real databases) |
| Non-repeatable read (read skew) | T1 reads 100, later reads 80 because T2 committed | Repeatable Read / snapshot isolation |
| Phantom | Re-running WHERE status='free' returns new rows | Serialisable, or predicate/range (gap) locks |
| Lost update | Both read 100, both write their own result; one is lost | Atomic update, optimistic version check, or SELECT FOR UPDATE |
| Write skew | Two transactions read the same condition and update different rows, together breaking an invariant | Serialisable, lock a guard row, or a constraint |

<iframe class="viz" src="/notes/viz/transactions-isolation-concurrency/anomalies-steps.html" title="Interleaved transactions showing dirty read, non-repeatable read, lost update and write skew, then a chooser for isolation level and anomaly" loading="lazy"></iframe>

:::note
**Non-repeatable vs phantom:** non-repeatable = the same row's value changed; phantom = the set of rows matching a condition changed.
:::

:::caution
**Write skew example:** Alice and Bob are both on call; the rule is at least one must be. Each checks "is someone else on call?" (yes), then takes themselves off. They update different rows, so no write conflict is detected, and nobody is on call. **Snapshot isolation allows this.**
:::

## 3. Isolation levels

| Level | Prevents | Still watch for |
| --- | --- | --- |
| Read Uncommitted | Little | Dirty reads and everything else |
| Read Committed (Postgres default) | Dirty reads and writes | Non-repeatable reads, lost updates, write skew |
| Repeatable Read / Snapshot (MySQL default) | Non-repeatable reads; each transaction sees a consistent snapshot | Write skew; engine-specific phantoms and lost updates |
| Serialisable | All the above: same result as some serial order | Aborts, retries, deadlocks, throughput cost |

> Isolation is the policy; concurrency control is the mechanism.

## 4. Concurrency control mechanisms

<iframe class="viz" src="/notes/viz/transactions-isolation-concurrency/concurrency-techniques-diagram.html" title="Concurrency control techniques" loading="lazy"></iframe>

### Optimistic vs pessimistic control

| | Optimistic (OCC) | Pessimistic (locking) |
| --- | --- | --- |
| Idea | Do the work, validate at commit | Lock first, then work |
| On conflict | Abort and retry | Wait (or deadlock and abort) |
| Best when | Low contention, user edits | High contention, retries expensive |
| Cost | Wasted work under contention | Waiting, deadlocks, lock overhead |

<iframe class="viz" src="/notes/viz/transactions-isolation-concurrency/optimistic-timeline-diagram.html" title="Optimistic strategy: the lock covers only check-and-commit" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/transactions-isolation-concurrency/pessimistic-timeline-diagram.html" title="Pessimistic strategy: the lock spans the whole sequence" loading="lazy"></iframe>

### Locking: shared, exclusive and granularity

- **Shared (S)** locks are compatible with each other; **exclusive (X)** locks conflict with everything.
- **Granularity:** row locks allow more concurrency; table locks are cheaper to manage but block more. **Intention locks** let row and table locks coexist.

<iframe class="viz" src="/notes/viz/transactions-isolation-concurrency/lock-types-diagram.html" title="Types of locks" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/transactions-isolation-concurrency/lock-granularity-diagram.html" title="Lock granularity: table, page, row" loading="lazy"></iframe>

### Two-phase locking (2PL) and deadlocks

- A growing phase acquiring locks, then a shrinking phase releasing them. Strict 2PL holds write locks until commit.
- Gives serialisability, but readers block writers and vice versa, so throughput and tail latency suffer.
- Phantoms need predicate or index-range (gap) locks, not just row locks.

<iframe class="viz" src="/notes/viz/transactions-isolation-concurrency/two-phase-locking-diagram.html" title="Two-phase locking: locks held over time" loading="lazy"></iframe>

<iframe class="viz" src="/notes/viz/transactions-isolation-concurrency/deadlock-cycle-diagram.html" title="A deadlock as a cycle" loading="lazy"></iframe>

:::caution
**Deadlock:** T1 holds A and waits for B; T2 holds B and waits for A. The database detects the cycle and aborts one. Acquiring locks in a consistent order reduces the risk.
:::

- **Locks vs latches:** locks protect logical data for transactions; latches are short-lived guards on in-memory structures (B-tree pages).

### Timestamp ordering

- **Timestamp ordering:** each transaction gets a logical timestamp; operations that arrive "too late" for their timestamp abort. No lock waits, but more aborts.

<iframe class="viz" src="/notes/viz/transactions-isolation-concurrency/validation-flow-diagram.html" title="Validation-based concurrency control" loading="lazy"></iframe>

### Multi-version concurrency control (MVCC)

**MVCC:** keep several versions of each row so readers see a consistent snapshot without waiting for writers.

<iframe class="viz" src="/notes/viz/transactions-isolation-concurrency/mvcc-versions-diagram.html" title="MVCC: row versions over time" loading="lazy"></iframe>

```txt
Account A versions
v1: £500  (committed)
v2: £700  (T2, not yet committed)

T1 snapshot before T2 commits → reads £500
T2 commits                    → new snapshots see £700
T1 reads again (snapshot)     → still £500
```

- Readers never block writers and writers never block readers. Writers still conflict with writers (locks or first-committer-wins).
- Old versions are cleaned up later (Postgres VACUUM, InnoDB purge); long transactions delay cleanup.
- <mark>MVCC is the mechanism; snapshot isolation is the guarantee.</mark>

### How serialisable isolation is implemented

| Approach | How | Example |
| --- | --- | --- |
| Actual serial execution | One thread; needs short in-memory transactions | Redis, VoltDB |
| 2PL | Pessimistic locking | Classic databases |
| Serialisable snapshot isolation (SSI) | Optimistic: run on a snapshot, abort at commit if a read was invalidated | Postgres Serialisable |

## 5. Worked examples and fixes

**Lost update on ticket stock: make check-and-decrement atomic**

```sql
UPDATE tickets
SET stock = stock - 1
WHERE event_id = 123 AND stock > 0;
-- 1 row affected = success, 0 = sold out
```

- Create the order in the same transaction.
- Very popular items still contend on one row.

**Lost update on an edited document: optimistic version check**

```sql
UPDATE documents
SET body = 'new text', version = version + 1
WHERE id = 42 AND version = 7;
-- 0 rows = someone else saved first: reload, merge or ask the user
```

- No long lock while a person edits.
- Live collaborative editing needs OT or CRDTs, not just OCC.

**Pessimistic: lock the row while you decide**

```sql
BEGIN;
SELECT stock FROM products WHERE id = 42 FOR UPDATE;
-- check, then
UPDATE products SET stock = stock - 1 WHERE id = 42;
COMMIT;
```

**Write skew: on-call rule.** Run the check and update at Serialisable with retries, or lock a shared guard row first.

:::caution
**Booking with no overlaps:** a snapshot will not stop another transaction inserting an overlapping booking. Use Serialisable, an exclusion constraint (Postgres), or materialise the conflict (a row per time slot to lock).
:::

## 6. Choosing the right approach

- Increment a counter or decrement stock: atomic conditional update.
- Stop users overwriting each other's edits: version column (OCC).
- High contention on scarce stock: short locking transaction, or a queue that serialises purchases.
- Stable report inside one transaction: snapshot isolation.
- Multi-row invariant or "no matching row exists": Serialisable, a guard row, or a constraint.
- Retries must redo the whole transaction and be safe for side effects (no double emails).
- Across services or shards: no shared transaction. Use sagas or the outbox pattern (see Sagas, and Delivery Guarantees, Idempotency and the Outbox).

:::tip[Interview checklist]
invariant → anomaly → isolation or mechanism → how it enforces it → cost (blocking, aborts, retries).
:::

## 7. Recall questions

Try answering before expanding each question.

<details><summary><strong>01 · Why does DDIA call atomicity "abortability"?</strong></summary>

**Answer:** Its value is that a failed transaction is fully undone, so the application can retry without leaving partial changes. It is not about concurrency.

</details>

<details><summary><strong>02 · A transfer debits A then the server crashes before crediting B. Which property protects you?</strong></summary>

**Answer:** Atomicity: the incomplete transaction is rolled back on recovery, so the debit disappears too.

</details>

<details><summary><strong>03 · Two clients increment a counter at the same time and one increment is lost. Name the anomaly and two fixes.</strong></summary>

**Answer:** Lost update. Use an atomic UPDATE ... SET n = n + 1, or an optimistic version check (or SELECT FOR UPDATE).

</details>

<details><summary><strong>04 · Explain write skew with the on-call doctors, and why snapshot isolation allows it.</strong></summary>

**Answer:** Both doctors see the other is on call and each removes themselves, updating different rows. Snapshot isolation only detects conflicts on the same row, so both commit and nobody is on call.

</details>

<details><summary><strong>05 · What is the difference between a non-repeatable read and a phantom?</strong></summary>

**Answer:** A non-repeatable read is the same row's value changing between reads. A phantom is the set of rows matching a condition changing because rows were inserted or deleted.

</details>

<details><summary><strong>06 · What are the default isolation levels in Postgres and MySQL InnoDB?</strong></summary>

**Answer:** Postgres: Read Committed. MySQL InnoDB: Repeatable Read.

</details>

<details><summary><strong>07 · When would you choose optimistic over pessimistic concurrency control?</strong></summary>

**Answer:** When conflicts are rare and you do not want to hold locks for long, such as a user editing a form. Under high contention, repeated aborts waste work and locking is better.

</details>

<details><summary><strong>08 · How does MVCC let readers avoid blocking writers?</strong></summary>

**Answer:** Writers create new versions instead of overwriting, and each reader sees the versions committed as of its snapshot, so it never waits for an in-progress write.

</details>

<details><summary><strong>09 · 2PL vs 2PC?</strong></summary>

**Answer:** Two-phase locking is a concurrency control method within a database (acquire locks, then release). Two-phase commit is a protocol for atomically committing one transaction across several participants.

</details>

<details><summary><strong>10 · How would you prevent double-booking a meeting room for overlapping times?</strong></summary>

**Answer:** Serialisable isolation with retries, a database exclusion constraint on overlapping ranges, or materialise slots as rows and lock them. A snapshot alone will not stop a concurrent insert.

</details>

<details><summary><strong>11 · Your database is ACID but a bug still unbalances credits and debits. How?</strong></summary>

**Answer:** Consistency in ACID is the application's responsibility. If the transaction's logic is wrong, or isolation is too weak for the invariant, the database will faithfully commit the wrong result.

</details>

<details><summary><strong>12 · Is "transactions do not scale" a good thing to say in an interview?</strong></summary>

**Answer:** No. Say instead that single-partition transactions are cheap, while cross-partition or cross-service transactions add coordination latency and failure modes, so you keep invariants inside one partition or use sagas.

</details>

---

**Sources:** your Databases (concurrency control) and Design Trade-offs (ACID vs BASE) notes; DDIA ch. 7; Database Internals ch. 5 (via your notes).
