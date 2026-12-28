---
title: Selection
description: "The k-th smallest value without sorting: partitioning, randomised quickselect in expected O(n), median of medians in worst-case O(n), with Java, Python and a step-through walkthrough."
sidebar:
  order: 2
---

**Selection** asks for the `k`-th smallest value in an unsorted array: the minimum, the median, the 90th percentile. Sorting answers it in `O(n log n)`, but that puts **every** element in order when you only need one.

**Quickselect** does it in expected `O(n)`.

:::note[The key step: partition]
Pick a **pivot** value and rearrange the range into three blocks: smaller than the pivot, equal to it, and larger. The equal block is now exactly where it would be in the sorted array.
:::

## At a glance

`n` is the number of elements.

| Method | Time | Extra space |
|--------|------|-------------|
| Sort, then index | `O(n log n)` | Depends on the sort |
| Quickselect, random pivot | `O(n)` expected, `O(n²)` worst | `O(1)` besides a working copy |
| Median of medians | `O(n)` worst | `O(log n)` recursion besides the copy |
| [Heap of size k](/notes/dsa/data-structures/heaps/priority-queues/) | `O(n log k)` | `O(k)` |

## Quickselect

`k` counts from `0`, so `k = 0` is the minimum. After one partition, the equal block occupies positions `lt … gt`:

- `k < lt`: the answer is in the smaller block. Continue there.
- `k > gt`: it is in the larger block. Continue there.
- Otherwise the pivot **is** the answer.

Only one side is ever visited, which is why it is cheaper than quicksort.

```text
a = 7 2 9 4 3 8 1      k = 3 (the median)
pivot 4:   2 3 1 | 4 | 9 8 7      pivot is at position 3 = k, so the answer is 4
```

## Partitioning in three blocks

Three indices walk the range. `lt` marks the end of the smaller block, `gt` the start of the larger one, and `i` examines the next unknown element:

- Smaller than the pivot: swap it to `lt`, and advance both `lt` and `i`.
- Larger: swap it to `gt` and move `gt` back. Do not advance `i`, since the swapped-in value is unexamined.
- Equal: advance `i`.

The equal block matters. With only "smaller" and "not smaller", an array of identical values would shrink by one element per pass, and cost `O(n²)` even with a random pivot.

## Implementation

Both functions copy the input, so the caller's array is unchanged.

```java
import java.util.*;

final class Selection {
    private static final Random RANDOM = new Random();

    static int quickSelect(int[] input, int k) {        // expected O(n)
        check(input, k);
        int[] a = input.clone();
        int lo = 0, hi = a.length - 1;
        while (true) {
            int pivot = a[lo + RANDOM.nextInt(hi - lo + 1)];
            int[] equal = partition(a, lo, hi, pivot);
            if (k < equal[0]) hi = equal[0] - 1;
            else if (k > equal[1]) lo = equal[1] + 1;
            else return pivot;
        }
    }

    static int medianOfMedians(int[] input, int k) {    // worst-case O(n)
        check(input, k);
        int[] a = input.clone();
        return select(a, 0, a.length - 1, k);
    }

    private static int select(int[] a, int lo, int hi, int k) {   // k is an index into a
        while (true) {
            if (hi - lo < 5) {
                Arrays.sort(a, lo, hi + 1);
                return a[k];
            }
            int m = lo;                                 // gather the group medians at the front
            for (int start = lo; start <= hi; start += 5) {
                int end = Math.min(start + 4, hi);
                Arrays.sort(a, start, end + 1);
                swap(a, m++, start + (end - start) / 2);
            }
            int pivot = select(a, lo, m - 1, lo + (m - 1 - lo) / 2);
            int[] equal = partition(a, lo, hi, pivot);
            if (k < equal[0]) hi = equal[0] - 1;
            else if (k > equal[1]) lo = equal[1] + 1;
            else return pivot;
        }
    }

    // Rearranges a[lo..hi] and returns {first, last} index of the values equal to pivot.
    static int[] partition(int[] a, int lo, int hi, int pivot) {
        int lt = lo, i = lo, gt = hi;
        while (i <= gt) {
            if (a[i] < pivot) swap(a, lt++, i++);
            else if (a[i] > pivot) swap(a, i, gt--);
            else i++;
        }
        return new int[] {lt, gt};
    }

    private static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }

    private static void check(int[] a, int k) {
        if (k < 0 || k >= a.length) throw new IllegalArgumentException("k out of range: " + k);
    }
}
```

```python
import random


def partition(a, lo, hi, pivot):
    """Rearrange a[lo..hi]; return the first and last index of the values equal to pivot."""
    lt, i, gt = lo, lo, hi
    while i <= gt:
        if a[i] < pivot:
            a[lt], a[i] = a[i], a[lt]
            lt += 1
            i += 1
        elif a[i] > pivot:
            a[i], a[gt] = a[gt], a[i]
            gt -= 1
        else:
            i += 1
    return lt, gt


def quick_select(values, k):                            # expected O(n)
    if not 0 <= k < len(values):
        raise ValueError("k out of range")
    a = list(values)
    lo, hi = 0, len(a) - 1
    while True:
        pivot = a[random.randint(lo, hi)]
        lt, gt = partition(a, lo, hi, pivot)
        if k < lt:
            hi = lt - 1
        elif k > gt:
            lo = gt + 1
        else:
            return pivot


def median_of_medians(values, k):                       # worst-case O(n)
    if not 0 <= k < len(values):
        raise ValueError("k out of range")
    return _select(list(values), 0, len(values) - 1, k)


def _select(a, lo, hi, k):                              # k is an index into a
    while True:
        if hi - lo < 5:
            a[lo:hi + 1] = sorted(a[lo:hi + 1])
            return a[k]
        m = lo                                          # gather the group medians at the front
        for start in range(lo, hi + 1, 5):
            end = min(start + 4, hi)
            a[start:end + 1] = sorted(a[start:end + 1])
            mid = start + (end - start) // 2
            a[m], a[mid] = a[mid], a[m]
            m += 1
        pivot = _select(a, lo, m - 1, lo + (m - 1 - lo) // 2)
        lt, gt = partition(a, lo, hi, pivot)
        if k < lt:
            hi = lt - 1
        elif k > gt:
            lo = gt + 1
        else:
            return pivot
```

<iframe class="viz" src="/notes/viz/quickselect/walkthrough.html" title="quickselect walkthrough" loading="lazy" allowfullscreen style="height:860px"></iframe>

## Why quickselect is linear

Partitioning a range costs time proportional to its length. If each pivot landed in the middle, the lengths would be `n, n/2, n/4, …`, which add up to less than `2n`. A random pivot is not always central, but it falls in the middle half with probability one half, and each such pivot removes at least a quarter of the range. So on average a constant number of passes shrinks the range by a constant factor, and the total stays `O(n)`.

The bad case is a pivot that is always the smallest or largest, giving `n + (n - 1) + … = O(n²)`. With a random pivot no particular input forces it.

## Median of medians

It removes the bad case by choosing the pivot carefully:

1. Cut the range into groups of five and find each group's median.
2. Recursively select the median of those medians, and use it as the pivot.

About half the group medians are at most the pivot, and each brings two more elements of its group with it. So at least roughly `3n/10` elements are on each side, and no more than about `7n/10` remain. The work is `T(n) ≤ T(n/5) + T(7n/10) + O(n)`, and because `1/5 + 7/10 < 1`, that solves to `O(n)`.

The constant factor is large. CLRS present it as a theoretical result, and random quickselect is what you would normally write.

## Edge cases and pitfalls

- **Off by one in `k`.** "The k-th largest" with `k` from 1 is index `n - k` here.
- **Many equal values.** Use the three-way partition.
- **A fixed pivot.** Always taking the first or last element lets particular input orders force `O(n²)`. Which orders depends on how the partition moves elements. Choose at random.
- **Modifying the caller's array.** Copy first, or document that it is reordered.
- **Streams.** Quickselect needs all the data in memory. For a stream, keep a heap of size `k`.

## Which method

| Need | Choice |
|------|--------|
| Minimum or maximum | One pass |
| One order statistic, data in memory | Quickselect |
| A hard worst-case guarantee | Median of medians |
| Top `k` from a stream | [Heap of size k](/notes/dsa/data-structures/heaps/priority-queues/) |
| Many order statistics from the same data | Sort once |

The trade-off with sorting is discussed further in [Heap vs Sorting](/notes/leetcode-patterns/heap-vs-sorting/).

## In interviews

| # | Problem | What it tests |
|---|---------|---------------|
| 215 | Kth Largest Element in an Array | Quickselect or a heap |
| 973 | K Closest Points to Origin | Selecting by a computed key |
| 75 | Sort Colors | The three-way partition on its own |
| 462 | Minimum Moves to Equal Array Elements II | The median is the best meeting point |

## Key takeaways

- Partitioning puts the pivot's values in their final positions.
- Quickselect recurses into one side only, giving expected `O(n)`.
- Three blocks keep duplicates from causing quadratic time.
- Median of medians guarantees `O(n)` at a higher constant.

## References

- CLRS, *Introduction to Algorithms*, 4th ed.: selection in expected linear time, pp. 230–236; in worst-case linear time, pp. 236–240.
- Sedgewick and Wayne, *Algorithms*, 4th ed.: selection by partitioning, pp. 345–347.
- Skiena, *The Algorithm Design Manual*: median and selection, pp. 514–516.
