---
title: Separate Chaining
description: "A hash table whose slots each hold a linked list. Insert, search and remove in expected O(1 + load factor), why the table must grow, and a tested Java and Python map, with a step-through of put, contains and remove."
sidebar:
  order: 2
---

**Separate chaining** is the simplest way to handle collisions in a [hash table](/notes/dsa/data-structures/hashing/hash-functions/). The table is an array of `m` **buckets**. Each bucket holds a linked list, called a **chain**, of every key whose hash is that bucket's index. A collision is no problem: the second key just joins the same chain.

:::note[The invariant]
Every stored key `k` is in chain `h(k)`, and in no other chain. So searching for `k` never looks outside one chain. The cost is the chain's length, and the average chain length is the **load factor** `α = n / m` (CLRS p. 278). Keep `α` bounded and every operation touches `O(1)` nodes on average.
:::

## At a glance

| Operation | Expected | Worst case | Notes |
|-----------|----------|------------|-------|
| `put(k, v)` | `O(1)` | `O(n)` if you must check for a duplicate in a long chain | Prepending to a chain is `O(1)`. Checking for an existing key scans the chain |
| `get(k)`, `containsKey(k)` | `Θ(1 + α)` | `Θ(n)` | Hash, then scan one chain |
| `remove(k)` | `Θ(1 + α)` | `Θ(n)` | Find the node, then unlink it |
| Resize | `O(n + m)` | same | Every key is placed again. Amortised `O(1)` per insert |
| Iterate all keys | `O(n + m)` | same | Must visit all `m` buckets, even empty ones |
| Space | `Θ(n + m)` | same | `m` bucket references plus `n` nodes |

The bounds come from CLRS Section 11.2: an unsuccessful and a successful search each take `Θ(1 + α)` on average under independent uniform hashing (Theorems 11.1 and 11.2, p. 279), while the worst case, every key in one chain, is `Θ(n)` (p. 278). Skiena tabulates the same: search `O(n/m)` expected and `O(n)` worst, insert and delete `O(1)` (Section 3.7, p. 95), and Grokking Data Structures gives the same figures in its Table 12.2 (p. 217).

## How it works

Take a table of 4 buckets and `h(k) = k mod 4`. Insert 5: bucket 1, which is empty, so the chain is `5`. Insert 9: it also hashes to bucket 1, so it is placed at the **head**, giving `9, 5`. Insert 12: bucket 0. Each insert is one hash and one pointer change.

Step through it. The first example inserts keys that collide, the second grows the table, and the last puts every key in one bucket, the worst case. The **contains** tab shows a search scanning only one chain, and the **remove** tab shows the node being unlinked.

<iframe class="viz" src="/notes/viz/separate-chaining/walkthrough.html" title="Hash table with separate chaining" loading="lazy" allowfullscreen style="height:1130px"></iframe>

Two design choices are visible in the code:

- **Insert at the head.** CLRS's `CHAINED-HASH-INSERT` prepends, which makes insertion `O(1)` in the worst case (p. 277). The catch is that it assumes the key is not already there. A map that must replace the value of an existing key has to scan the chain first, as the walkthrough does, and Grokking Data Structures makes the same point: add at the front for speed, or at the tail after a full scan to avoid duplicates (p. 215).
- **Singly or doubly linked chains?** CLRS shows doubly linked chains, because if the delete operation is handed the node itself it can unlink it in `O(1)`; with singly linked chains it would have to find the predecessor first (pp. 277 to 278). But a map's `remove(key)` starts with a **key**, not a node, so it has to search anyway and a singly linked chain costs nothing extra. Grokking Data Structures recommends deleting by key for that reason (p. 217).

## Why the load factor decides everything

If the table never grew, `α = n / m` would climb without limit and every chain would grow with it. Under independent uniform hashing the expected chain length is exactly `α`, an unsuccessful search examines `α` nodes on average, and a successful one examines about `1 + α/2` (CLRS pp. 279 to 281; the derivation in the proof of Theorem 11.2 ends with `1 + α/2 − α/2n`). A simulation agrees. It inserts `α · 65,536` random-slot keys into 65,536 buckets and counts the nodes examined:

| α | unsuccessful search (measured / `α`) | successful search (measured / `1 + α/2`) |
|---|------|------|
| 0.25 | 0.25 / 0.25 | 1.13 / 1.12 |
| 0.50 | 0.50 / 0.50 | 1.25 / 1.25 |
| 0.75 | 0.75 / 0.75 | 1.37 / 1.38 |
| 0.90 | 0.90 / 0.90 | 1.45 / 1.45 |

(These count nodes examined, not time. They assume each key goes to a uniformly random bucket, which is the uniform hashing assumption.) The practical reading is that if `n = O(m)`, then `α = O(1)` and every operation is `O(1)` on average (CLRS p. 281). The assumption that keeps it true is the one from [Hash Functions](/notes/dsa/data-structures/hashing/hash-functions/): keys spread evenly. A hash function that sends many keys to the same bucket turns the structure back into one list. Multiples of 1024 inserted into a power-of-two table with plain `k mod m` all land in bucket 0: in the tested class below, 1,000 such keys produced one chain of length 1,000.

### Growing the table

To hold `α` down, **resize** when it passes a threshold: allocate a bigger array and move every key. You cannot copy the buckets across, because a key's bucket is `h(k) mod m`, and `m` has changed. Each node has to be **rehashed** into its new bucket. The class below doubles when `α` would exceed 1.

That one resize costs `O(n + m)`, but doubling makes them rare. The argument is the same one as for a [dynamic array](/notes/dsa/data-structures/arrays-and-strings/dynamic-arrays/): a resize at size `n` is paid for by the `n` inserts since the last one, so the amortised cost stays `O(1)`. Sedgewick and Wayne state it as Proposition N: with resizing, any sequence of `t` operations takes expected time proportional to `t`, with memory within a constant factor of the number of keys (p. 475). For chaining they keep the average chain length between 2 and 8, and say resizing is optional if you can estimate `n` in advance (p. 474). Java's `HashMap` starts with 16 buckets and resizes at a load factor of 0.75 by default, doubling each time (constants `DEFAULT_INITIAL_CAPACITY` and `DEFAULT_LOAD_FACTOR` in the OpenJDK source).

## A complete Java implementation

Compiled with `javac --release 17 -Xlint:all` and compared with `java.util.HashMap` on 3,000 random sequences of `put`, `get`, `remove` and `containsKey`, over small and large key ranges including `Integer.MIN_VALUE` and `Integer.MAX_VALUE`, plus string keys.

```java
/** A hash map using separate chaining. Expected O(1) get, put and remove. */
public class ChainedHashMap<K, V> {
    private static final class Node<K, V> {
        final K key;
        V value;
        Node<K, V> next;
        Node(K key, V value, Node<K, V> next) { this.key = key; this.value = value; this.next = next; }
    }

    private Node<K, V>[] table = newTable(4);
    private int size;

    @SuppressWarnings({"unchecked", "rawtypes"})
    private static <K, V> Node<K, V>[] newTable(int m) { return (Node<K, V>[]) new Node[m]; }

    public int size() { return size; }

    // Clears the sign bit so the result is never negative, then reduces it to a bucket.
    private int indexFor(Object key, int m) { return (key.hashCode() & 0x7fffffff) % m; }

    public V get(K key) {
        for (Node<K, V> p = table[indexFor(key, table.length)]; p != null; p = p.next)
            if (p.key.equals(key)) return p.value;
        return null;
    }

    public boolean containsKey(K key) {
        for (Node<K, V> p = table[indexFor(key, table.length)]; p != null; p = p.next)
            if (p.key.equals(key)) return true;
        return false;
    }

    /** Returns the previous value for the key, or null. */
    public V put(K key, V value) {
        int i = indexFor(key, table.length);
        for (Node<K, V> p = table[i]; p != null; p = p.next) {
            if (p.key.equals(key)) { V old = p.value; p.value = value; return old; }
        }
        table[i] = new Node<>(key, value, table[i]);   // prepend: O(1)
        if (++size > table.length) resize(2 * table.length);
        return null;
    }

    /** Returns the removed value, or null if the key was absent. */
    public V remove(K key) {
        int i = indexFor(key, table.length);
        Node<K, V> prev = null;
        for (Node<K, V> p = table[i]; p != null; prev = p, p = p.next) {
            if (p.key.equals(key)) {
                if (prev == null) table[i] = p.next; else prev.next = p.next;
                size--;
                return p.value;
            }
        }
        return null;
    }

    private void resize(int m) {
        Node<K, V>[] old = table;
        table = newTable(m);
        for (Node<K, V> head : old)
            for (Node<K, V> p = head; p != null; ) {
                Node<K, V> next = p.next;           // reuse the node: no allocation
                int i = indexFor(p.key, m);
                p.next = table[i];
                table[i] = p;
                p = next;
            }
    }

    /** Length of the longest chain: handy for seeing how well the hash function spreads keys. */
    public int longestChain() {
        int best = 0;
        for (Node<K, V> head : table) {
            int len = 0;
            for (Node<K, V> p = head; p != null; p = p.next) len++;
            best = Math.max(best, len);
        }
        return best;
    }
}
```

Notes on the choices:

- `indexFor` clears the sign bit, as explained on the previous page, so a negative `hashCode()` cannot give a negative index.
- `put` returns the old value like `Map.put`. A new key goes at the head of its chain.
- `resize` **reuses the nodes** instead of allocating new ones: it relinks each node into the new table. The order of keys within a chain may change, which is fine because chains are unordered.
- `containsKey` is separate from `get` so that a stored `null` value can be told apart from a missing key.

## The same in Python

Python programmers use the built-in `dict`, so this class exists to show the mechanism. It was checked against `dict` on 3,000 random sequences with integer, string and tuple keys.

```python
class ChainedHashMap:
    """Hash map with separate chaining. Expected O(1) get, put and remove."""

    def __init__(self):
        self._table = [[] for _ in range(4)]      # each bucket is a list of [key, value] pairs
        self._size = 0

    def __len__(self):
        return self._size

    def _bucket(self, key):
        return self._table[hash(key) % len(self._table)]   # % is never negative for a positive m

    def get(self, key, default=None):
        for k, v in self._bucket(key):
            if k == key:
                return v
        return default

    def __contains__(self, key):
        return any(k == key for k, _ in self._bucket(key))

    def put(self, key, value):
        bucket = self._bucket(key)
        for pair in bucket:
            if pair[0] == key:
                pair[1] = value                    # replace the value
                return
        bucket.append([key, value])
        self._size += 1
        if self._size > len(self._table):          # keep the load factor at most 1
            self._resize(2 * len(self._table))

    def remove(self, key):
        bucket = self._bucket(key)
        for i, (k, _) in enumerate(bucket):
            if k == key:
                del bucket[i]
                self._size -= 1
                return True
        return False

    def _resize(self, m):
        old = self._table
        self._table = [[] for _ in range(m)]
        for bucket in old:
            for pair in bucket:
                self._table[hash(pair[0]) % m].append(pair)   # every index changes with m
```

`list.append` adds to the **end** of a bucket here, where the Java version prepends. Both are fine: appending to a Python list is `O(1)` amortised, and prepending would be `O(length)`. The `% len(self._table)` is safe for negative hashes, unlike in Java.

## What the real libraries do

- **Java `HashMap`** is a chained hash table. A bucket with 8 or more nodes is converted to a balanced tree once the table has at least 64 buckets, so a bad hash function costs `O(log n)` per lookup instead of `O(n)` (`TREEIFY_THRESHOLD` and `MIN_TREEIFY_CAPACITY` in the source). It also keeps its table size a power of two and spreads the hash with `h ^ (h >>> 16)`, as covered on the previous page. `HashSet` is a `HashMap` with dummy values.
- **`LinkedHashMap`** adds a linked list through the entries to remember insertion order.
- **`TreeMap`** is not a hash table. It keeps keys sorted, so it supports range queries and the smallest key, in `O(log n)`.

## Ordered operations are the cost

Sedgewick and Wayne point out the main limitation: hashing deliberately scatters the keys, so any order is lost, and finding the minimum, the maximum, a range or a successor takes linear time (p. 468). Skiena's table says the same: successor, predecessor, minimum and maximum are `O(n + m)` for a chained table (p. 95). If you need those operations, use a balanced search tree (`TreeMap`), not a hash table.

## Edge cases and pitfalls

| Mistake | What goes wrong | How to avoid it |
|---------|-----------------|-----------------|
| Never resizing | `α` grows, chains lengthen, the table drifts toward a single list | Resize by doubling when `α` passes a limit |
| Copying buckets to the new array without rehashing | Keys sit in the wrong bucket and are never found | Recompute `h(k) mod m` for every key |
| Inserting without checking for an existing key | The same key appears twice, and `get` returns whichever is first | Scan the chain before prepending, as `put` does |
| Mutating a key after inserting it | Its stored bucket no longer matches its hash | Immutable keys |
| A poor hash function or a bad table size | Many keys in one chain, `O(n)` operations | A good hash, a mixing step, or a universal family |
| Treating `null` from `get` as "absent" | A stored `null` value is indistinguishable | Use `containsKey` |
| Removing from the middle of a singly linked chain without tracking the previous node | The chain is broken | Trail a `prev` pointer, or relink from the predecessor |
| Iterating while inserting | Concurrent modification, or a resize mid-loop | Collect first, or use a library iterator that detects it |

## Comparison

| | Separate chaining | [Open addressing](/notes/dsa/data-structures/hashing/open-addressing/) |
|---|---|---|
| Load factor `α` | Can exceed 1 | Cannot exceed 1 |
| Memory | A node per key (object header, pointers) | One or two flat arrays |
| Cache behaviour | Pointer chasing between nodes | Slots in a row |
| Delete | Unlink a node | Needs care: a tombstone or shifting keys back |
| Degrades with load | Gracefully: cost grows like `1 + α` | Sharply as `α` approaches 1 |
| Sensitive to a poor hash | Long chains | Long clusters, which is worse |

Sedgewick and Wayne conclude that it is normally not justified to choose one over the other on performance alone, and that in practice the difference is that chaining allocates a small block per key while linear probing uses two large arrays (p. 477).

## Interview use

| Problem | LeetCode | Idea |
|---------|----------|------|
| Design HashMap | 706 | This class: array of buckets, `hash % m`, a list per bucket. Interviewers usually accept a fixed size |
| Design HashSet | 705 | The same, keys only |
| LRU Cache | 146 | A hash map for `O(1)` lookup plus a doubly linked list for recency order |
| Two Sum | 1 | A map from value to index |
| Insert Delete GetRandom O(1) | 380 | A map from value to its index in an array, so deletion can swap with the last element |

The sentence to say: "I will use a hash map: expected constant-time insert and lookup, with chaining to handle collisions and a resize so the load factor stays bounded."

## Key takeaways

- A chained table is an array of linked lists. A key lives in chain `h(k)` and nowhere else.
- Expected cost is `Θ(1 + α)` where `α = n / m`. Resize by doubling to keep `α` constant, and the amortised cost per operation is `O(1)`.
- Insert at the head of a chain is `O(1)`, but a map must scan the chain first to avoid a duplicate. Delete by key searches anyway, so a singly linked chain is enough.
- After a resize every key must be rehashed, because its bucket depends on `m`.
- The worst case is `Θ(n)`: all keys in one chain. Java answers with tree bins, and a randomised or universal hash makes it unlikely.
- Hash tables give up ordering. For sorted access use a tree.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Section 11.2, "Hash tables": chaining, `CHAINED-HASH-INSERT`, `-SEARCH` and `-DELETE`, the load factor, and Theorems 11.1 and 11.2 (pp. 275 to 281).
- Sedgewick and Wayne, *Algorithms* (4th ed.), Section 3.4: hashing with separate chaining, Algorithm 3.5 (pp. 464 to 465), Proposition K (p. 466), ordered operations (p. 468), array resizing and Proposition N (pp. 474 to 475), memory and comparison (pp. 476 to 477).
- Skiena, *The Algorithm Design Manual* (2nd ed.), Section 3.7.1, "Collision Resolution": chaining and the cost table (pp. 93 to 95).
- La Rocca, *Grokking Data Structures*, Chapter 12: chaining, singly versus doubly linked chains, and Table 12.2 (pp. 215 to 217).
- OpenJDK `java.util.HashMap` source (JDK 25): `DEFAULT_INITIAL_CAPACITY`, `DEFAULT_LOAD_FACTOR`, `TREEIFY_THRESHOLD`, `MIN_TREEIFY_CAPACITY`, and `resize()`.
