---
title: Sparse Tables
description: "O(1) range minimum on an array that never changes: the doubling table, two overlapping blocks and why that needs an idempotent operation, with Java, Python and a step-through walkthrough."
sidebar:
  order: 3
---

A **sparse table** answers "what is the smallest value between positions `l` and `r`?" in `O(1)`, on an array that **never changes**. It pays for that with `O(n log n)` time and space up front.

:::note[The invariant]
`table[k][i]` is the minimum of the block of `2^k` elements starting at position `i`.
:::

## At a glance

`n` is the number of elements.

| Operation | Cost |
|-----------|------|
| Build | `O(n log n)` |
| Query a range | `O(1)` |
| Change an element | Not supported: rebuild in `O(n log n)` |
| Space | `O(n log n)` |

## Building by doubling

Row `0` is the array itself, since a block of one element is its own minimum. A block of `2^k` elements is two blocks of `2^(k-1)` side by side, so each entry is the smaller of two entries in the row above:

```text
table[k][i] = min( table[k-1][i], table[k-1][i + 2^(k-1)] )

a        5  2  4  7  1  3
k = 0    5  2  4  7  1  3      blocks of 1
k = 1    2  2  4  1  1         blocks of 2
k = 2    2  1  1               blocks of 4
```

Row `k` has `n - 2^k + 1` entries, and there are `⌊lg n⌋ + 1` rows.

## Querying with two overlapping blocks

For a range of length `len = r - l + 1`, take the largest `k` with `2^k ≤ len`. One block of that size starting at `l` and one ending at `r` together cover the whole range:

```text
min(1..5):  len = 5, k = 2
block at 1 covers 1..4
block at 2 covers 2..5        answer = min(table[2][1], table[2][2])
```

The blocks overlap, so some elements are looked at twice. For a minimum that changes nothing, because `min(x, x) = x`. An operation with this property is called **idempotent**. Minimum, maximum, gcd, bitwise AND and bitwise OR are idempotent. **Sum is not:** the overlap would be counted twice.

## Implementation

Positions are `0` to `n - 1` and both ends are included. Java's version has no imports.

```java
final class SparseTable {
    private final int[][] table;                        // table[k][i]: minimum of 2^k elements from i
    private final int n;

    SparseTable(int[] a) {
        n = a.length;
        if (n == 0) throw new IllegalArgumentException("empty array");
        int rows = 32 - Integer.numberOfLeadingZeros(n);    // floor(lg n) + 1
        table = new int[rows][];
        table[0] = a.clone();
        for (int k = 1; k < rows; k++) {
            int half = 1 << (k - 1);
            table[k] = new int[n - (1 << k) + 1];
            for (int i = 0; i < table[k].length; i++)
                table[k][i] = Math.min(table[k - 1][i], table[k - 1][i + half]);
        }
    }

    int min(int l, int r) {
        if (l < 0 || r >= n || l > r) throw new IndexOutOfBoundsException("range " + l + ".." + r);
        int k = 31 - Integer.numberOfLeadingZeros(r - l + 1);   // largest k with 2^k <= length
        return Math.min(table[k][l], table[k][r - (1 << k) + 1]);
    }
}
```

```python
class SparseTable:
    def __init__(self, a):
        self.n = len(a)
        if self.n == 0:
            raise ValueError("empty array")
        self.table = [list(a)]                          # table[k][i]: minimum of 2^k elements from i
        for k in range(1, self.n.bit_length()):
            prev, half = self.table[k - 1], 1 << (k - 1)
            self.table.append([min(prev[i], prev[i + half])
                               for i in range(self.n - (1 << k) + 1)])

    def min(self, l, r):
        if not 0 <= l <= r < self.n:
            raise IndexError((l, r))
        k = (r - l + 1).bit_length() - 1                # largest k with 2^k <= length
        return min(self.table[k][l], self.table[k][r - (1 << k) + 1])
```

<iframe class="viz" src="/notes/viz/sparse-table/walkthrough.html" title="sparse table walkthrough" loading="lazy" allowfullscreen style="height:1100px"></iframe>

## Edge cases and pitfalls

- **Using it for sums.** The two blocks overlap. Use [prefix sums](/notes/leetcode-patterns/prefix-sums-and-difference-arrays/) instead.
- **The second block's start.** It is `r - 2^k + 1`, so that the block **ends** at `r`.
- **Finding `k` with floating point.** `log(len) / log(2)` can round the wrong way for exact powers of two. Use the bit operations shown.
- **Changing data.** One changed element can affect entries in every row, up to `2^k` of them in row `k`. If values change, use a [segment tree](/notes/dsa/data-structures/advanced/segment-trees/).
- **Memory.** For `n = 10⁶` the table has about 19 million entries.

## Sparse table or something else

| Need | Choice |
|------|--------|
| Range sum, static data | [Prefix sums](/notes/leetcode-patterns/prefix-sums-and-difference-arrays/) |
| Range minimum or maximum, static data, many queries | Sparse table |
| Range minimum or maximum with updates | [Segment tree](/notes/dsa/data-structures/advanced/segment-trees/) |
| Maximum of each fixed-size window as it slides | [Monotonic deque](/notes/leetcode-patterns/monotonic-deque/) |

## In interviews

A sparse table is rarely required. It is useful when an array is fixed and a solution asks for many range minima, often inside a binary search.

| # | Problem | How it helps |
|---|---------|--------------|
| 1438 | Longest Continuous Subarray With Absolute Diff Less Than or Equal to Limit | Range max and min in `O(1)` inside a binary search on the length |
| 239 | Sliding Window Maximum | Works, though a monotonic deque is faster and uses less memory |

## Key takeaways

- Precompute the answer for every block whose length is a power of two.
- Any range is covered by two such blocks, so a query is `O(1)`.
- The overlap is only safe for idempotent operations.
- The data must not change.

The five books these notes are built on do not cover sparse tables beyond passing mentions, so this page has no book references.
