---
title: Fenwick Trees
description: "Prefix sums that survive updates in one short array: lowbit, what each slot covers, O(log n) add and query, O(n) build, with Java, Python and a step-through walkthrough."
sidebar:
  order: 2
---

A **Fenwick tree**, also called a **binary indexed tree** (BIT), keeps running totals of an array that changes. It adds to one element and sums any prefix in `O(log n)`, using one array and a few lines of code.

:::note[The invariant]
Number the slots from `1`. Slot `i` stores the sum of the `lowbit(i)` elements **ending at position `i`**, where `lowbit(i)` is the value of the lowest set bit of `i`.
:::

## At a glance

`n` is the number of elements.

| Operation | Cost |
|-----------|------|
| Build | `O(n)` |
| Add to one element | `O(log n)` |
| Sum of a prefix or a range | `O(log n)` |
| Space | `O(n)`: `n + 1` slots |

## lowbit

`lowbit(i)` is the largest power of two that divides `i`. In code it is `i & -i`: negating a number flips every bit above its lowest set bit, so the two share only that bit.

```text
 i   binary   lowbit   slot i holds positions
 1    0001      1      1
 2    0010      2      1..2
 3    0011      1      3
 4    0100      4      1..4
 5    0101      1      5
 6    0110      2      5..6
 7    0111      1      7
 8    1000      8      1..8
```

## The two walks

**Prefix sum up to `i`.** Take slot `i`, which covers the last `lowbit(i)` positions. Subtract `lowbit(i)` from `i` and repeat until `i` is `0`. The blocks sit side by side and cover exactly `1 … i`. For `i = 7` that is slots `7`, `6` and `4`.

**Add to position `i`.** Every slot whose block contains `i` must change. Start at slot `i`, then keep adding `lowbit(i)` to reach the next larger block that contains it, until past `n`. For `i = 3` with `n = 8` that is slots `3`, `4` and `8`.

Each step of the sum removes one set bit. Each step of the add at least doubles the lowbit. Both therefore take `O(log n)` steps.

## Building in O(n)

Calling `add` once per element costs `O(n log n)`. Instead, visit slots in increasing order, put each element into its slot, and pass the slot's finished total to the next block that contains it. Each slot does this once.

## Implementation

The public methods use positions `0` to `n - 1`. The `+ 1` to the internal numbering happens inside the class, because slot `0` cannot be used: its lowbit is `0` and a walk would never move. Java's version has no imports.

```java
final class FenwickTree {
    private final long[] tree;                          // slots 1..n; slot 0 is unused
    private final int n;

    FenwickTree(int[] a) {
        n = a.length;
        tree = new long[n + 1];
        for (int i = 1; i <= n; i++) {
            tree[i] += a[i - 1];
            int up = i + (i & -i);
            if (up <= n) tree[up] += tree[i];
        }
    }

    void add(int index, long delta) {
        if (index < 0 || index >= n) throw new IndexOutOfBoundsException("index " + index);
        for (int i = index + 1; i <= n; i += i & -i) tree[i] += delta;
    }

    long prefixSum(int index) {                         // sum of positions 0..index; index -1 gives 0
        if (index < -1 || index >= n) throw new IndexOutOfBoundsException("index " + index);
        long total = 0;
        for (int i = index + 1; i > 0; i -= i & -i) total += tree[i];
        return total;
    }

    long rangeSum(int l, int r) {                       // both ends included
        if (l < 0 || l > r) throw new IndexOutOfBoundsException("range " + l + ".." + r);
        return prefixSum(r) - prefixSum(l - 1);
    }
}
```

```python
class FenwickTree:
    def __init__(self, a):
        self.n = len(a)
        self.tree = [0] * (self.n + 1)                  # slots 1..n; slot 0 is unused
        for i in range(1, self.n + 1):
            self.tree[i] += a[i - 1]
            up = i + (i & -i)
            if up <= self.n:
                self.tree[up] += self.tree[i]

    def add(self, index, delta):
        if not 0 <= index < self.n:
            raise IndexError(index)
        i = index + 1
        while i <= self.n:
            self.tree[i] += delta
            i += i & -i

    def prefix_sum(self, index):                        # sum of positions 0..index; index -1 gives 0
        if not -1 <= index < self.n:
            raise IndexError(index)
        total, i = 0, index + 1
        while i > 0:
            total += self.tree[i]
            i -= i & -i
        return total

    def range_sum(self, l, r):                          # both ends included
        if not 0 <= l <= r:
            raise IndexError((l, r))
        return self.prefix_sum(r) - self.prefix_sum(l - 1)
```

<iframe class="viz" src="/notes/viz/fenwick-tree/walkthrough.html" title="Fenwick tree walkthrough" loading="lazy" allowfullscreen style="height:1100px"></iframe>

## Variations

- **Setting a value.** `add` takes a change. To assign a new value, keep a copy of the array and call `add(i, (long) newValue - oldValue)`. The cast matters: the difference between two `int` values may not fit in an `int`.
- **Range add, point query.** Store differences: add `d` at `l` and `-d` at `r + 1` (skipped when `r` is the last position). The value at `i` is then `prefixSum(i)`.
- **Range add, range sum.** Two Fenwick trees together can do it.
- **Finding by running total.** If no element is negative, the first position where the prefix sum reaches `k` can be found in `O(log n)` by trying block sizes from the largest down.
- **Two dimensions.** Nest the loops, one per coordinate, for `O(log rows · log cols)`.

## Edge cases and pitfalls

- **Zero-based slots.** A walk that starts at slot `0` loops forever on the way up, since `0 & -0` is `0`. Convert to 1-based once, at the edge of the class.
- **Change versus new value.** Passing the new value to `add` is the most common bug.
- **Minimum and maximum.** Range queries work by subtracting one prefix from another, and a minimum cannot be subtracted. A Fenwick tree can hold prefix maxima if values only ever increase. For general updates or arbitrary ranges, use a [segment tree](/notes/dsa/data-structures/advanced/segment-trees/).
- **Overflow.** Keep totals in `long`.

## Fenwick tree or something else

| Need | Choice |
|------|--------|
| Range sums, values never change | [Prefix sums](/notes/leetcode-patterns/prefix-sums-and-difference-arrays/) |
| All updates first, then all reads | [Difference array](/notes/leetcode-patterns/prefix-sums-and-difference-arrays/) |
| Updates and sums mixed together | Fenwick tree |
| Range minimum or maximum with updates | [Segment tree](/notes/dsa/data-structures/advanced/segment-trees/) |

## In interviews

| # | Problem | What it tests |
|---|---------|---------------|
| 307 | Range Sum Query - Mutable | The structure as it is |
| 315 | Count of Smaller Numbers After Self | Counting over compressed values, scanning from the right |
| 493 | Reverse Pairs | The same idea with a doubled condition |
| 1649 | Create Sorted Array through Instructions | Counts of smaller and greater values so far |

## Key takeaways

- Slot `i` holds the sum of the `lowbit(i)` elements ending at `i`.
- Sum walks down by removing the lowest bit. Add walks up by adding it.
- Both are `O(log n)`, and building is `O(n)`.
- It needs an operation that can be undone, such as addition, to answer arbitrary ranges.

The five books these notes are built on do not cover Fenwick trees, so this page has no book references.
