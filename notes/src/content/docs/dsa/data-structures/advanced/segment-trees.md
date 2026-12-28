---
title: Segment Trees
description: "Range queries over an array that changes: build, point update, range sum and minimum, lazy range updates and why each costs O(log n), with Java, Python and a step-through walkthrough."
sidebar:
  order: 1
---

A **segment tree** answers questions about a stretch of an array, such as "what is the sum of positions 2 to 6?", while the array keeps changing. Both the question and the change cost `O(log n)`.

The two simple alternatives each fail on one side. Adding up the stretch on every query costs `O(n)` per query. A [prefix-sum array](/notes/leetcode-patterns/prefix-sums-and-difference-arrays/) answers in `O(1)`, but one changed value forces `O(n)` work to rebuild it.

:::note[The invariant]
Each node stands for a range of positions and stores the combined value of that range. A leaf stands for one position. An inner node's two children split its range in half, and its value is **its children's values combined**. [Lazy updates](#lazy-range-updates) relax this: the children may be temporarily out of date.
:::

## At a glance

`n` is the number of elements.

| Operation | Cost |
|-----------|------|
| Build | `O(n)` |
| Change one element | `O(log n)` |
| Query a range | `O(log n)` |
| Add a value to a whole range (lazy) | `O(log n)` |
| Space | `O(n)`: an array of `4n` slots, twice that with lazy updates |

## The layout

The tree is stored in an array, with no node objects. The root is slot `1`, and the children of slot `node` are `2 · node` and `2 · node + 1`. A node covering positions `lo` to `hi` splits at `mid = (lo + hi) / 2`, rounded down, into `lo … mid` and `mid + 1 … hi`.

```text
a = 5 8 6 3 2 7

                 31 [0..5]
          19 [0..2]        12 [3..5]
     13 [0..1]  6 [2]   5 [3..4]   7 [5]
    5 [0]  8 [1]       3 [3]  2 [4]
```

**Why `4n` slots.** The tree has only `2n - 1` nodes, but when `n` is not a power of two some slot numbers are skipped. The tree has `⌈lg n⌉ + 1` levels, so the largest slot number is below `2^(⌈lg n⌉ + 1)`, which is less than `4n`.

## The three operations

**Build.** Fill the leaves, then set each parent from its two children on the way back up. Every node is computed once, so this is `O(n)`.

**Point update.** Walk from the root to the one leaf, change it, and recompute each node on the way back. Only the nodes whose range contains that position change.

**Range query.** Start at the root and compare the node's range with the query:

- **No overlap:** contribute nothing.
- **Entirely inside:** return the stored value and go no deeper.
- **Partly inside:** ask both children and combine their answers.

## Implementation

Positions are `0` to `n - 1` and ranges include both ends. Both classes reject an empty array and a range outside the array. Java's versions have no imports.

### Range sum with point updates

```java
final class SegmentTree {
    private final int n;
    private final long[] tree;                          // long: sums of ints can overflow an int

    SegmentTree(int[] a) {
        if (a.length == 0) throw new IllegalArgumentException("empty array");
        n = a.length;
        tree = new long[4 * n];
        build(a, 1, 0, n - 1);
    }

    private void build(int[] a, int node, int lo, int hi) {
        if (lo == hi) { tree[node] = a[lo]; return; }
        int mid = (lo + hi) / 2;
        build(a, 2 * node, lo, mid);
        build(a, 2 * node + 1, mid + 1, hi);
        tree[node] = tree[2 * node] + tree[2 * node + 1];
    }

    void set(int i, int value) {
        if (i < 0 || i >= n) throw new IndexOutOfBoundsException("index " + i);
        set(1, 0, n - 1, i, value);
    }

    private void set(int node, int lo, int hi, int i, int value) {
        if (lo == hi) { tree[node] = value; return; }
        int mid = (lo + hi) / 2;
        if (i <= mid) set(2 * node, lo, mid, i, value);
        else          set(2 * node + 1, mid + 1, hi, i, value);
        tree[node] = tree[2 * node] + tree[2 * node + 1];
    }

    long query(int l, int r) {
        if (l < 0 || r >= n || l > r) throw new IndexOutOfBoundsException("range " + l + ".." + r);
        return query(1, 0, n - 1, l, r);
    }

    private long query(int node, int lo, int hi, int l, int r) {
        if (r < lo || hi < l) return 0;                 // no overlap
        if (l <= lo && hi <= r) return tree[node];      // entirely inside
        int mid = (lo + hi) / 2;
        return query(2 * node, lo, mid, l, r) + query(2 * node + 1, mid + 1, hi, l, r);
    }
}
```

```python
class SegmentTree:
    def __init__(self, a):
        if not a:
            raise ValueError("empty array")
        self.n = len(a)
        self.tree = [0] * (4 * self.n)
        self._build(a, 1, 0, self.n - 1)

    def _build(self, a, node, lo, hi):
        if lo == hi:
            self.tree[node] = a[lo]
            return
        mid = (lo + hi) // 2
        self._build(a, 2 * node, lo, mid)
        self._build(a, 2 * node + 1, mid + 1, hi)
        self.tree[node] = self.tree[2 * node] + self.tree[2 * node + 1]

    def set(self, i, value):
        if not 0 <= i < self.n:
            raise IndexError(i)
        self._set(1, 0, self.n - 1, i, value)

    def _set(self, node, lo, hi, i, value):
        if lo == hi:
            self.tree[node] = value
            return
        mid = (lo + hi) // 2
        if i <= mid:
            self._set(2 * node, lo, mid, i, value)
        else:
            self._set(2 * node + 1, mid + 1, hi, i, value)
        self.tree[node] = self.tree[2 * node] + self.tree[2 * node + 1]

    def query(self, l, r):
        if not 0 <= l <= r < self.n:
            raise IndexError((l, r))
        return self._query(1, 0, self.n - 1, l, r)

    def _query(self, node, lo, hi, l, r):
        if r < lo or hi < l:                            # no overlap
            return 0
        if l <= lo and hi <= r:                         # entirely inside
            return self.tree[node]
        mid = (lo + hi) // 2
        return (self._query(2 * node, lo, mid, l, r)
                + self._query(2 * node + 1, mid + 1, hi, l, r))
```

### Range minimum

The shape is the same. Two things change: the way children are combined, and what "no overlap" returns. That value must never win, so it is the largest possible for a minimum. A real element equal to it is still handled correctly, because a valid range always includes at least one real element.

```java
final class MinSegmentTree {
    private final int n;
    private final int[] tree;

    MinSegmentTree(int[] a) {
        if (a.length == 0) throw new IllegalArgumentException("empty array");
        n = a.length;
        tree = new int[4 * n];
        build(a, 1, 0, n - 1);
    }

    private void build(int[] a, int node, int lo, int hi) {
        if (lo == hi) { tree[node] = a[lo]; return; }
        int mid = (lo + hi) / 2;
        build(a, 2 * node, lo, mid);
        build(a, 2 * node + 1, mid + 1, hi);
        tree[node] = Math.min(tree[2 * node], tree[2 * node + 1]);
    }

    void set(int i, int value) {
        if (i < 0 || i >= n) throw new IndexOutOfBoundsException("index " + i);
        set(1, 0, n - 1, i, value);
    }

    private void set(int node, int lo, int hi, int i, int value) {
        if (lo == hi) { tree[node] = value; return; }
        int mid = (lo + hi) / 2;
        if (i <= mid) set(2 * node, lo, mid, i, value);
        else          set(2 * node + 1, mid + 1, hi, i, value);
        tree[node] = Math.min(tree[2 * node], tree[2 * node + 1]);
    }

    int query(int l, int r) {
        if (l < 0 || r >= n || l > r) throw new IndexOutOfBoundsException("range " + l + ".." + r);
        return query(1, 0, n - 1, l, r);
    }

    private int query(int node, int lo, int hi, int l, int r) {
        if (r < lo || hi < l) return Integer.MAX_VALUE;
        if (l <= lo && hi <= r) return tree[node];
        int mid = (lo + hi) / 2;
        return Math.min(query(2 * node, lo, mid, l, r), query(2 * node + 1, mid + 1, hi, l, r));
    }
}
```

```python
class MinSegmentTree:
    def __init__(self, a):
        if not a:
            raise ValueError("empty array")
        self.n = len(a)
        self.tree = [0] * (4 * self.n)
        self._build(a, 1, 0, self.n - 1)

    def _build(self, a, node, lo, hi):
        if lo == hi:
            self.tree[node] = a[lo]
            return
        mid = (lo + hi) // 2
        self._build(a, 2 * node, lo, mid)
        self._build(a, 2 * node + 1, mid + 1, hi)
        self.tree[node] = min(self.tree[2 * node], self.tree[2 * node + 1])

    def set(self, i, value):
        if not 0 <= i < self.n:
            raise IndexError(i)
        self._set(1, 0, self.n - 1, i, value)

    def _set(self, node, lo, hi, i, value):
        if lo == hi:
            self.tree[node] = value
            return
        mid = (lo + hi) // 2
        if i <= mid:
            self._set(2 * node, lo, mid, i, value)
        else:
            self._set(2 * node + 1, mid + 1, hi, i, value)
        self.tree[node] = min(self.tree[2 * node], self.tree[2 * node + 1])

    def query(self, l, r):
        if not 0 <= l <= r < self.n:
            raise IndexError((l, r))
        return self._query(1, 0, self.n - 1, l, r)

    def _query(self, node, lo, hi, l, r):
        if r < lo or hi < l:
            return float("inf")
        if l <= lo and hi <= r:
            return self.tree[node]
        mid = (lo + hi) // 2
        return min(self._query(2 * node, lo, mid, l, r),
                   self._query(2 * node + 1, mid + 1, hi, l, r))
```

## Lazy range updates

Adding `d` to every element in a range, one point update at a time, costs `O(k log n)` for `k` elements. **Lazy propagation** brings it to `O(log n)`.

When a node lies entirely inside the update range, fix that node's own sum (`d` times the number of positions it covers), write `d` in a second array `lazy[node]`, and stop. The note means "my descendants have not been told yet". The next operation that needs to go below that node first **pushes** the note down to both children.

The invariant for an inner node of a sum tree is then: its stored sum equals its two children's stored sums plus `lazy[node]` times the number of positions it covers.

```java
final class LazySegmentTree {
    private final int n;
    private final long[] tree, lazy;                    // lazy[node]: still to be added below node

    LazySegmentTree(int[] a) {
        if (a.length == 0) throw new IllegalArgumentException("empty array");
        n = a.length;
        tree = new long[4 * n];
        lazy = new long[4 * n];
        build(a, 1, 0, n - 1);
    }

    private void build(int[] a, int node, int lo, int hi) {
        if (lo == hi) { tree[node] = a[lo]; return; }
        int mid = (lo + hi) / 2;
        build(a, 2 * node, lo, mid);
        build(a, 2 * node + 1, mid + 1, hi);
        tree[node] = tree[2 * node] + tree[2 * node + 1];
    }

    private void apply(int node, int lo, int hi, long d) {
        tree[node] += d * (hi - lo + 1);
        lazy[node] += d;
    }

    private void push(int node, int lo, int hi) {
        if (lazy[node] == 0) return;
        int mid = (lo + hi) / 2;
        apply(2 * node, lo, mid, lazy[node]);
        apply(2 * node + 1, mid + 1, hi, lazy[node]);
        lazy[node] = 0;
    }

    void add(int l, int r, int d) {
        check(l, r);
        add(1, 0, n - 1, l, r, d);
    }

    private void add(int node, int lo, int hi, int l, int r, int d) {
        if (r < lo || hi < l) return;
        if (l <= lo && hi <= r) { apply(node, lo, hi, d); return; }
        push(node, lo, hi);
        int mid = (lo + hi) / 2;
        add(2 * node, lo, mid, l, r, d);
        add(2 * node + 1, mid + 1, hi, l, r, d);
        tree[node] = tree[2 * node] + tree[2 * node + 1];
    }

    long query(int l, int r) {
        check(l, r);
        return query(1, 0, n - 1, l, r);
    }

    private long query(int node, int lo, int hi, int l, int r) {
        if (r < lo || hi < l) return 0;
        if (l <= lo && hi <= r) return tree[node];
        push(node, lo, hi);
        int mid = (lo + hi) / 2;
        return query(2 * node, lo, mid, l, r) + query(2 * node + 1, mid + 1, hi, l, r);
    }

    private void check(int l, int r) {
        if (l < 0 || r >= n || l > r) throw new IndexOutOfBoundsException("range " + l + ".." + r);
    }
}
```

```python
class LazySegmentTree:
    def __init__(self, a):
        if not a:
            raise ValueError("empty array")
        self.n = len(a)
        self.tree = [0] * (4 * self.n)
        self.lazy = [0] * (4 * self.n)                  # still to be added below the node
        self._build(a, 1, 0, self.n - 1)

    def _build(self, a, node, lo, hi):
        if lo == hi:
            self.tree[node] = a[lo]
            return
        mid = (lo + hi) // 2
        self._build(a, 2 * node, lo, mid)
        self._build(a, 2 * node + 1, mid + 1, hi)
        self.tree[node] = self.tree[2 * node] + self.tree[2 * node + 1]

    def _apply(self, node, lo, hi, d):
        self.tree[node] += d * (hi - lo + 1)
        self.lazy[node] += d

    def _push(self, node, lo, hi):
        if self.lazy[node] == 0:
            return
        mid = (lo + hi) // 2
        self._apply(2 * node, lo, mid, self.lazy[node])
        self._apply(2 * node + 1, mid + 1, hi, self.lazy[node])
        self.lazy[node] = 0

    def add(self, l, r, d):
        self._check(l, r)
        self._add(1, 0, self.n - 1, l, r, d)

    def _add(self, node, lo, hi, l, r, d):
        if r < lo or hi < l:
            return
        if l <= lo and hi <= r:
            self._apply(node, lo, hi, d)
            return
        self._push(node, lo, hi)
        mid = (lo + hi) // 2
        self._add(2 * node, lo, mid, l, r, d)
        self._add(2 * node + 1, mid + 1, hi, l, r, d)
        self.tree[node] = self.tree[2 * node] + self.tree[2 * node + 1]

    def query(self, l, r):
        self._check(l, r)
        return self._query(1, 0, self.n - 1, l, r)

    def _query(self, node, lo, hi, l, r):
        if r < lo or hi < l:
            return 0
        if l <= lo and hi <= r:
            return self.tree[node]
        self._push(node, lo, hi)
        mid = (lo + hi) // 2
        return (self._query(2 * node, lo, mid, l, r)
                + self._query(2 * node + 1, mid + 1, hi, l, r))

    def _check(self, l, r):
        if not 0 <= l <= r < self.n:
            raise IndexError((l, r))
```

<iframe class="viz" src="/notes/viz/segment-tree/walkthrough.html" title="segment tree walkthrough" loading="lazy" allowfullscreen style="height:1300px"></iframe>

## Why a query is O(log n)

A node is only explored further when the query covers **part** of it. That happens only if one of the two ends of the query falls inside the node's range. On any one level the node ranges do not overlap, so at most two nodes on a level are partly covered: one holding the left end and one holding the right end. Each passes to two children, so at most four nodes are visited per level. With `O(log n)` levels, the total is `O(log n)`.

A point update follows one root-to-leaf path. A lazy range update explores the same nodes a query for that range would, so it has the same bound.

## Edge cases and pitfalls

- **Array size.** `2n` slots are not enough for this recursive layout. Use `4n`.
- **Overflow.** A sum of many `int` values can exceed the `int` range. Keep sums, and lazy amounts, in `long`.
- **The "no overlap" value.** It must leave the other answer unchanged: `0` for sum and gcd, the largest value for minimum, the smallest for maximum.
- **Forgetting to push.** With lazy updates, every operation that goes into the children must push first. Otherwise it reads stale values.
- **Forgetting the length in a lazy sum.** Adding `d` to a node covering `len` positions adds `d · len` to its sum. For a minimum or maximum it adds just `d`.
- **Assignment instead of addition.** "Set the whole range to `v`" needs a separate flag for "nothing pending", because `0` is a real value to assign.
- **Growing the array.** The shape is fixed by `n`. Appending means rebuilding, or sizing for the maximum up front.

## Segment tree or something else

| Need | Choice |
|------|--------|
| Range sums, values never change | [Prefix sums](/notes/leetcode-patterns/prefix-sums-and-difference-arrays/): `O(1)` queries |
| Range minimum, values never change | [Sparse table](/notes/dsa/data-structures/advanced/sparse-tables/): `O(1)` queries |
| Point updates and range sums | [Fenwick tree](/notes/dsa/data-structures/advanced/fenwick-trees/): less code and memory |
| Point updates and range minimum or maximum | Segment tree |
| Range updates and range queries | Segment tree with lazy propagation |

## In interviews

| # | Problem | What it tests |
|---|---------|---------------|
| 307 | Range Sum Query - Mutable | Point update and range sum |
| 315 | Count of Smaller Numbers After Self | A tree over values that counts what has been seen |
| 732 | My Calendar III | Range add and global maximum |
| 699 | Falling Squares | Range maximum with range assignment, over compressed coordinates |

## Key takeaways

- Each node stores the combined value of its range, and its children split that range in half. With lazy updates, the children can lag behind until a push.
- Build is `O(n)`. Point updates and range queries are `O(log n)`.
- It works for any associative combine: sum, minimum, maximum, gcd.
- Lazy propagation records a pending change on a node and pushes it down only when needed.
- Use `4n` slots.

The five books these notes are built on do not cover segment trees in any depth, so this page has no book references.
