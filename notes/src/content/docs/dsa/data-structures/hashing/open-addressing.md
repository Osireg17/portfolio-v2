---
title: Open Addressing
description: "A hash table with no linked lists: on a collision, probe for another slot in the same array. Linear probing and double hashing, why deletion is the hard part, clustering, and a tested Java and Python map with a step-through."
sidebar:
  order: 3
---

**Open addressing** resolves collisions without any extra structure. Every key lives in the table array itself. To insert, compute the key's home slot. If it is taken, try another slot, then another, following a fixed **probe sequence**, until an empty one turns up. To search, follow the same sequence and stop at the first empty slot (CLRS Section 11.4, p. 293).

:::note[The invariant]
For every stored key `k`, **every slot on `k`'s probe sequence before the slot where `k` sits is occupied.** Searching relies on it: an empty slot on the path proves `k` is absent. Everything awkward about open addressing, above all deletion, comes from not breaking this rule.
:::

The memory that chaining spends on pointers is spent here on empty slots. Sedgewick and Wayne put it this way: rather than using space for references in linked lists, use it for the empty entries that mark the ends of probe sequences (p. 471). Skiena observes that the highest-performing hash tables generally rely on open addressing (Section 3.7.1, p. 93).

## At a glance

| Operation | Expected (load factor `α` kept below 1/2) | Notes |
|-----------|-----------|-------|
| `get(k)` | `O(1)` | Probe until the key or an empty slot |
| `put(k, v)` | `O(1)` amortised | Probe to the first empty slot, plus occasional resizing |
| `remove(k)` | `O(1)` | Needs the shifting step below, or a tombstone |
| Resize | `O(n + m)` | Every key is placed again |
| Space | `Θ(m)`, with `m` between `2n` and `8n` here | Flat arrays, no per-key objects |
| Worst case | `Θ(n)` | One long cluster |

CLRS shows the table can never hold more than `m` keys, so `α ≤ 1` and the table must be resized before it fills (p. 293). A full or nearly full table makes searches long: a search miss in a full table has to go all the way round.

## Linear probing

The simplest probe sequence is to try `h(k)`, then `h(k) + 1`, then `h(k) + 2`, and so on, wrapping past the end of the array back to slot 0. CLRS writes it `h(k, i) = (h1(k) + i) mod m` (equation 11.6, p. 297), and Skiena calls it sequential probing (p. 94). With a table of 8 slots and `h(k) = k mod 8`:

- Insert 12: slot 4. Insert 20: also slot 4 (20 mod 8 = 4), taken, so slot 5. Insert 4: slot 4 taken, slot 5 taken, slot 6. Insert 36: 36 mod 8 = 4, taken, taken, taken, slot 7.
- Four keys that all want slot 4 now occupy slots 4 to 7. That is a **cluster**.

Step through it. The first tab inserts keys and shows the table doubling when it reaches half full. **contains** follows the probe path, and **remove** is explained in the next section.

<iframe class="viz" src="/notes/viz/open-addressing/walkthrough.html" title="Linear probing hash table" loading="lazy" allowfullscreen style="height:1190px"></iframe>

### Why search can stop at an empty slot

`put` placed the key in the **first** empty slot on its probe sequence, so when `get` walks the same sequence, an empty slot means the key was never placed beyond it. CLRS makes this argument for its `HASH-SEARCH` (p. 294). It holds only while no slot on a path has been emptied after the key was inserted, which is why deletion needs care.

### Primary clustering

Linear probing has a well-known weakness. A key that hashes anywhere into a cluster is added to its **end**, so clusters grow, and larger clusters are hit more often. CLRS: an empty slot preceded by `i` full slots is filled next with probability `(i + 1) / m`, so long runs tend to get longer (pp. 303 to 304). Sedgewick and Wayne explain the cost: the average cost of a search miss is proportional to the **squares** of the cluster lengths, because a run of length `t` costs about `t(t + 1)/2` probes summed over every starting position (pp. 472 to 473).

That is why the load factor matters so much more here than for chaining. Sedgewick and Wayne's Proposition M gives the expected probes for linear probing under uniform hashing:

- search hit: about `½ (1 + 1 / (1 − α))`
- search miss or insert: about `½ (1 + 1 / (1 − α)²)`

(p. 473). At `α = 1/2` that is about 3/2 and 5/2 probes. A simulation of random-slot keys in a 65,536-slot table agrees, and shows the growth:

| α | hit: measured / formula | miss: measured / formula |
|---|------|------|
| 0.25 | 1.16 / 1.17 | 1.38 / 1.39 |
| 0.50 | 1.51 / 1.50 | 2.54 / 2.50 |
| 0.75 | 2.50 / 2.50 | 8.31 / 8.50 |

Going from half full to three-quarters full multiplies the cost of a miss by more than three. Sedgewick and Wayne therefore use linear probing only below half full, and **resize** to keep it there: double when `n ≥ m/2`, and halve when `n ≤ m/8`. A client that adds more than expected otherwise meets not just slow searches but an infinite loop once the table fills (p. 474). The class below follows that rule.

## Deletion is the hard part

Suppose 12, 20, 4 and 36 sit in slots 4 to 7 as above, and you remove 20 by setting slot 5 to empty. A later search for 4 starts at its home slot 4, finds 12, moves to slot 5, finds it empty, and wrongly reports that 4 is missing. The invariant is broken. There are two ways to repair it.

**Tombstones.** Instead of emptying the slot, mark it `DELETED`. Search steps over a tombstone, and insertion may reuse one. CLRS describes this and warns about its cost: afterwards, search times no longer depend on the load factor `α`, because tombstones stay in the table and still lengthen probe sequences, so chaining is frequently chosen when keys must be deleted (pp. 294 to 295). Grokking Data Structures lists the same drawback (p. 219).

**Shifting keys back.** For linear probing, you can delete without any marker. CLRS gives `LINEAR-PROBING-HASH-DELETE` (pp. 302 to 303), and Sedgewick and Wayne give an alternative that removes and re-inserts every key in the cluster to the right of the hole (p. 471). The walkthrough's **remove** tab runs the CLRS version:

1. Empty the slot, creating a **hole** at `q`.
2. Scan the slots after it, one by one, with `p`, until an empty slot ends the cluster.
3. For each key `x` at `p`, ask whether the hole lies on the path from `x`'s home slot to `p`: that is, `(q − home) mod m < (p − home) mod m`. If so, a search for `x` would stop at the hole, so **move `x` back into the hole**. The hole is now at `p`, so continue the scan from there.
4. If not, `x` can stay. Keep scanning.

The check is the invariant restated: every slot between a key's home and its position must stay occupied. CLRS's example (Figure 11.6, p. 303) is a table of size 10 with `h(k) = k mod 10`, built by inserting 74, 43, 93, 18, 82, 38, 92. Deleting 43 from slot 3 moves 93 up to slot 3, then 92 up to slot 5, and nothing else needs to move. The method works for linear probing only, because with linear probing every key follows the same simple cyclic order. General open addressing has no such guarantee, which is why it needs tombstones (CLRS p. 302).

## Other probe sequences

- **Quadratic probing**: `h(k, i) = (h(k) + a·i + b·i²) mod m`. The formula is Grokking Data Structures' (p. 218). It spreads colliding keys instead of piling them in a run, but two keys with the same home slot still follow the same path.
- **Double hashing**: `h(k, i) = (h1(k) + i · h2(k)) mod m`. The step size depends on the key, so two keys that collide at the first probe usually follow different paths. For the sequence to visit every slot, `h2(k)` must be relatively prime to `m`: make `m` prime and let `h2` return a value from 1 to `m − 1`, or make `m` a power of two and `h2` always odd (CLRS pp. 295 to 296). CLRS's Figure 11.5 has `m = 13`, `h1(k) = k mod 13` and `h2(k) = 1 + (k mod 11)`: the key 14 probes slots 1, 5 and then 9, where it fits, which is `1 + 4i` modulo 13. Double hashing gives `Θ(m²)` probe sequences, compared with `m` for linear probing, and performs close to the ideal (p. 296).
- **The ideal analysed in CLRS**: with independent uniform permutation hashing and no deletions, an unsuccessful search needs at most `1 / (1 − α)` probes on average (Theorem 11.6, p. 298), and a successful one at most `(1/α) · ln(1 / (1 − α))` (Theorem 11.8, p. 299). At `α = 0.5` those are 2 and about 1.39, and at `α = 0.9` they are 10 and about 2.56 (CLRS gives 1.387 and 2.559 on p. 300).

## Why linear probing is still popular

By the probe-count measure alone, double hashing beats linear probing. But probe counts are not the full cost on a real machine. CLRS explains that memory is organised in cache blocks, often 64 bytes, and once a block is loaded, reading the next slots in it is much faster than fetching a different block. Linear probing's probes are consecutive, so they mostly stay within one block, and what is a drawback in the simple model, clustering, becomes an advantage (pp. 301 and 304). CLRS goes as far as saying that linear probing becomes the collision-resolution method of choice in the presence of a memory hierarchy (p. 302). There is a theorem behind it: if the hash function is 5-independent and `α ≤ 2/3`, linear probing takes expected constant time per operation (Theorem 11.9, p. 304), so a good hash function matters more than usual.

## A complete Java implementation

Compiled with `javac --release 17 -Xlint:all` and compared with `java.util.HashMap` on 3,000 random sequences of `put`, `get`, `remove` and `containsKey`, including `Integer.MIN_VALUE` and `Integer.MAX_VALUE` as keys and a mix of small and large key ranges, plus string keys.

```java
/** A hash map using linear probing. Expected O(1) get, put and remove while at most half full. */
public class LinearProbingHashMap<K, V> {
    private K[] keys = newArray(8);
    private V[] vals = newArray(8);
    private int size;

    @SuppressWarnings("unchecked")
    private static <T> T[] newArray(int m) { return (T[]) new Object[m]; }

    public int size() { return size; }

    private int indexFor(Object key, int m) { return (key.hashCode() & 0x7fffffff) % m; }

    private int find(K key) {
        for (int i = indexFor(key, keys.length); keys[i] != null; i = (i + 1) % keys.length)
            if (keys[i].equals(key)) return i;
        return -1;
    }

    public V get(K key) {
        int i = find(key);
        return i < 0 ? null : vals[i];
    }

    public boolean containsKey(K key) { return find(key) >= 0; }

    public V put(K key, V value) {
        if (size >= keys.length / 2) resize(2 * keys.length);   // never more than half full
        int i = indexFor(key, keys.length);
        while (keys[i] != null) {
            if (keys[i].equals(key)) { V old = vals[i]; vals[i] = value; return old; }
            i = (i + 1) % keys.length;
        }
        keys[i] = key;
        vals[i] = value;
        size++;
        return null;
    }

    public V remove(K key) {
        int q = find(key);
        if (q < 0) return null;
        V removed = vals[q];
        size--;
        int m = keys.length;
        while (true) {
            keys[q] = null;
            vals[q] = null;
            int p = q;
            while (true) {
                p = (p + 1) % m;
                if (keys[p] == null) {
                    if (size > 0 && m > 8 && size <= m / 8) resize(m / 2);   // keep memory proportional to size
                    return removed;
                }
                int home = indexFor(keys[p], m);
                if ((q - home + m) % m < (p - home + m) % m) break;     // the hole q is on p's probe path
            }
            keys[q] = keys[p];
            vals[q] = vals[p];
            q = p;
        }
    }

    private void resize(int m) {
        K[] oldKeys = keys;
        V[] oldVals = vals;
        keys = newArray(m);
        vals = newArray(m);
        size = 0;
        for (int i = 0; i < oldKeys.length; i++)
            if (oldKeys[i] != null) put(oldKeys[i], oldVals[i]);
    }

    /** Length of the longest run of occupied slots (the largest cluster). */
    public int longestCluster() {
        int best = 0, run = 0;
        for (int i = 0; i < 2 * keys.length; i++) {          // twice round the ring, to count a wrapped run
            if (keys[i % keys.length] != null) { run++; best = Math.max(best, Math.min(run, keys.length)); } else run = 0;
        }
        return best;
    }
}
```

Notes on the choices:

- `keys[i] == null` means empty, so `null` keys are not allowed. A real library would use a sentinel object, as the Python version does.
- `put` resizes **first**, before probing, so there is always at least one empty slot and the probe loop is guaranteed to end. This follows Sedgewick and Wayne (p. 474).
- `resize` creates fresh arrays and calls `put` for each old key. It must re-insert, not copy, because slot positions depend on `m`.
- `remove` is the shifting scheme from the previous section. After it, the table is halved if it has become one-eighth full.
- Everything stays between 1/8 and 1/2 full once it has grown past 8 slots, so memory is always within a constant factor of the number of keys.

## The same in Python

Checked against `dict` on 3,000 random sequences, with integer, string, tuple and `None` keys, which works because the empty marker is a private sentinel object.

```python
_EMPTY = object()                                  # marks a slot that holds no key


class LinearProbingHashMap:
    """Hash map with linear probing. Expected O(1) get, put and remove while at most half full."""

    def __init__(self):
        self._keys = [_EMPTY] * 8
        self._vals = [None] * 8
        self._size = 0

    def __len__(self):
        return self._size

    def _find(self, key):
        m = len(self._keys)
        i = hash(key) % m
        while self._keys[i] is not _EMPTY:
            if self._keys[i] == key:
                return i
            i = (i + 1) % m                        # wrap past the end
        return -1

    def get(self, key, default=None):
        i = self._find(key)
        return default if i < 0 else self._vals[i]

    def __contains__(self, key):
        return self._find(key) >= 0

    def put(self, key, value):
        if self._size >= len(self._keys) // 2:     # never more than half full
            self._resize(2 * len(self._keys))
        m = len(self._keys)
        i = hash(key) % m
        while self._keys[i] is not _EMPTY:
            if self._keys[i] == key:
                self._vals[i] = value
                return
            i = (i + 1) % m
        self._keys[i], self._vals[i] = key, value
        self._size += 1

    def remove(self, key):
        q = self._find(key)
        if q < 0:
            return False
        self._size -= 1
        m = len(self._keys)
        while True:
            self._keys[q], self._vals[q] = _EMPTY, None      # open a hole at q
            p = q
            while True:
                p = (p + 1) % m
                if self._keys[p] is _EMPTY:                  # end of the cluster
                    if self._size > 0 and m > 8 and self._size <= m // 8:
                        self._resize(m // 2)                 # keep memory proportional to size
                    return True
                home = hash(self._keys[p]) % m
                if (q - home) % m < (p - home) % m:          # the hole q is on p's probe path
                    break
            self._keys[q], self._vals[q] = self._keys[p], self._vals[p]
            q = p

    def _resize(self, m):
        old_keys, old_vals = self._keys, self._vals
        self._keys, self._vals, self._size = [_EMPTY] * m, [None] * m, 0
        for k, v in zip(old_keys, old_vals):
            if k is not _EMPTY:
                self.put(k, v)
```

## When 1,000 keys behave like 500

The previous page showed that multiples of 1024 in a power-of-two table with `k mod m` all fall into one chain. The same keys in the linear-probing class above form two runs of 500 occupied slots, because with a table of 2,048 slots `i · 1024 mod 2048` is only ever 0 or 1024. Every insert or miss then scans, on average, about 250 slots. Open addressing is less forgiving of a poor hash function than chaining, because one overloaded region spreads into its neighbours. Use a mixing step or a randomised function, as on [Hash Functions](/notes/dsa/data-structures/hashing/hash-functions/).

## Edge cases and pitfalls

| Mistake | What goes wrong | How to avoid it |
|---------|-----------------|-----------------|
| Letting the table fill | A search miss never meets an empty slot: an infinite loop | Resize before inserting, at `α = 1/2` |
| Setting a slot to empty on delete | Later keys on the same probe path become unreachable | Shift keys back (linear probing) or use a tombstone |
| Tombstones never cleaned up | Probe sequences stay long even when `n` is small | Rebuild the table when tombstones pile up |
| Forgetting to wrap with `% m` | Index out of bounds at the end of the array | `(i + 1) % m` |
| Copying slots to a bigger array unchanged | Keys sit at positions that no longer match `h(k) mod m` | Re-insert every key |
| A power-of-two table with a weak hash | Large clusters | Mix the high bits in, or use a prime size |
| Using `null` as both a key and the empty marker | A stored `null` key looks like an empty slot | Disallow `null` or use a sentinel |
| Step size sharing a factor with `m` in double hashing | The probe sequence visits only part of the table (CLRS Exercise 11.4-5) | Prime `m`, or power-of-two `m` with an odd step |
| Choosing it when keys are deleted often | Tombstones erode performance | Chaining, or linear probing with shift-back deletion |

## Comparison

| | Linear probing | Double hashing | [Separate chaining](/notes/dsa/data-structures/hashing/separate-chaining/) |
|---|---|---|---|
| Extra memory per key | none | none | a node and pointer |
| Maximum load factor | 1, but keep it below 1/2 | 1, but resize well before | unbounded |
| Cache behaviour | best | worse, probes jump | worst, pointer chasing |
| Clustering | primary clusters | little | none |
| Deletion | shift back, no marker | tombstone | unlink |
| Probe sequences | `m` | `Θ(m²)` | not applicable |
| Table size constraint | any | `m` prime or a power of two | any |

## Interview use

| Problem | LeetCode | Idea |
|---------|----------|------|
| Design HashMap | 706 | Either scheme is accepted. Chaining is shorter to write and has easy deletion |
| Design HashSet | 705 | Same |
| Design a hash table with open addressing | (common follow-up) | Be ready to explain the tombstone, and why a naive delete breaks lookups |
| Contains Duplicate | 217 | A hash set. Know its expected cost and its memory |
| Subarray Sum Equals K | 560 | Prefix sums in a hash map: see [Prefix Sums](/notes/leetcode-patterns/prefix-sums-and-difference-arrays/) |

The sentence to say: "Open addressing stores keys directly in the array and probes on a collision. It needs a low load factor, and deleting means either a tombstone or shifting the cluster back, because emptying a slot would cut other keys' probe paths."

## Key takeaways

- Open addressing keeps all keys in the array and follows a probe sequence on collision. Searches stop at the first empty slot.
- The invariant is that every slot before a key on its path is occupied. Insertion keeps it, and **deletion must restore it**: with a tombstone, or, for linear probing, by moving keys back.
- Linear probing is fast in practice thanks to cache locality, but it forms clusters, and a miss costs about `½(1 + 1/(1 − α)²)` probes. Keep `α` below 1/2 by doubling at `n ≥ m/2`.
- Double hashing spreads keys better, and needs a step size relatively prime to `m`.
- The table cannot exceed a load factor of 1, so a resize is mandatory, not optional.
- Compared with chaining it uses less memory and has better locality, and it degrades faster under load or a poor hash function.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Section 11.4, "Open addressing": probing, `HASH-INSERT` and `HASH-SEARCH`, deletion with `DELETED`, double hashing, linear probing and Theorems 11.6 and 11.8 (pp. 293 to 300). Section 11.5, "Practical considerations": memory hierarchies, deletion with linear probing (`LINEAR-PROBING-HASH-DELETE`, Figure 11.6), primary clustering, and Theorem 11.9 (pp. 301 to 304).
- Sedgewick and Wayne, *Algorithms* (4th ed.), Section 3.4: hashing with linear probing, Algorithm 3.6 (p. 470), deletion by re-insertion (p. 471), clustering (p. 472), Proposition M (p. 473), array resizing (p. 474), Proposition N (p. 475).
- Skiena, *The Algorithm Design Manual* (2nd ed.), Section 3.7.1: open addressing and sequential probing, deletion (pp. 93 to 94).
- La Rocca, *Grokking Data Structures*, Chapter 12: open addressing, linear and quadratic probing, and the drawbacks of open addressing (pp. 217 to 219).
