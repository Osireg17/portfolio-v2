---
title: "Heap or Sort?"
description: "Choosing between sorting, a heap and quickselect for top K, kth element, merging and streaming problems, with the cost of each and a decision guide."
sidebar:
  order: 30
---

"Find the largest `k`", "the kth smallest", "the next best item" can all be done by sorting, by a heap, or by quickselect. They give the same answers and differ in cost, in how much data they must hold, and in how much code they need. The right choice depends on whether the data is static or streaming, how large `k` is, and whether you need the items in order.

## At a glance

| Approach | Time | Extra space | Streams | Output |
|----------|------|-------------|---------|--------|
| Sort everything, take a slice | `O(n log n)` | `O(1)` to `O(n)` | No: needs all data | Fully sorted |
| Size-`k` heap | `O(n log k)` | `O(k)` | Yes | The `k` items, unordered until drained |
| Build a heap, pop `k` times | `O(n + k log n)` | `O(n)` | No | The `k` items in order |
| Quickselect | Expected `O(n)`, worst `O(n²)` | `O(1)` (in place) | No | The kth value, with one side partitioned |
| Counting or bucket sort | `O(n + range)` | `O(range)` | Sometimes | Sorted by small integer keys |

## When to sort

- The data is static, `k` is large (close to `n`), or you need **all** the elements in order.
- You want the simplest, least error-prone code, and `n log n` fits the limits.
- You need several different ranks from the same data. Sort once, then each rank is an index.
- A sorted order gives extra structure that you will also use (binary search, grouping equal items, two pointers).

```java
static int kthLargestBySort(int[] a, int k) {
    int[] s = a.clone();
    Arrays.sort(s);                                   // O(n log n)
    return s[s.length - k];
}
```

```python
def kth_largest_by_sort(a, k):
    return sorted(a, reverse=True)[k - 1]             # O(n log n)
```

## When to use a heap

- **Streaming or unbounded data.** You cannot sort what you cannot hold. A size-`k` heap keeps `O(k)` memory.
- **`k` is much smaller than `n`.** `O(n log k)` beats `O(n log n)`, and for `k` around 10 it is close to linear.
- **The data changes and you keep asking for the extreme.** Dijkstra, scheduling, "next event", merging sorted streams. A heap keeps a priority queue up to date in `O(log n)` per change.
- **You need the next best repeatedly,** not all items sorted at once, and you may stop early.
- **A running median** over a growing set (two heaps).

See [Heap and Top K](/notes/leetcode-patterns/heap-and-top-k/) for the code. A size-`k` heap holds the `k` best so far, so for the largest items it is a min-heap whose root is the one to evict.

## When to use quickselect

Quickselect partitions the array around a pivot, like quicksort, but recurses only into the side that contains the target position. It finds the kth element in expected `O(n)` time and `O(1)` extra space, but it changes the array (so work on a copy if you must keep the original), it needs all the data in memory, and it has an `O(n²)` worst case for bad pivots. A random pivot makes the bad case very unlikely, and a three-way partition keeps many equal values from slowing it down.

```java
static final Random RNG = new Random();

static int kthLargestSelect(int[] nums, int k) {
    int[] a = nums.clone();                           // work on a copy
    int target = a.length - k, lo = 0, hi = a.length - 1;
    while (lo < hi) {
        int p = a[lo + RNG.nextInt(hi - lo + 1)];     // random pivot value
        int lt = lo, i = lo, gt = hi;                 // a[lo..lt-1] < p, a[lt..i-1] == p, a[gt+1..hi] > p
        while (i <= gt) {
            if (a[i] < p) swap(a, lt++, i++);
            else if (a[i] > p) swap(a, i, gt--);
            else i++;
        }
        if (target < lt) hi = lt - 1;                 // the target is in the "smaller" part
        else if (target > gt) lo = gt + 1;            // the target is in the "larger" part
        else return p;                                // the target position holds a value equal to the pivot
    }
    return a[lo];
}

static void swap(int[] a, int i, int j) { int t = a[i]; a[i] = a[j]; a[j] = t; }
```

```python
import random

def kth_largest_select(nums, k):
    a = nums[:]                                       # work on a copy
    target = len(a) - k
    lo, hi = 0, len(a) - 1
    while lo < hi:
        p = a[random.randint(lo, hi)]                 # random pivot value
        lt, i, gt = lo, lo, hi                        # a[lo:lt] < p, a[lt:i] == p, a[gt+1:hi+1] > p
        while i <= gt:
            if a[i] < p:
                a[lt], a[i] = a[i], a[lt]
                lt += 1
                i += 1
            elif a[i] > p:
                a[i], a[gt] = a[gt], a[i]
                gt -= 1
            else:
                i += 1
        if target < lt:
            hi = lt - 1                               # the target is in the "smaller" part
        elif target > gt:
            lo = gt + 1                               # the target is in the "larger" part
        else:
            return p                                  # the target position holds a value equal to the pivot
    return a[lo]
```

Java needs `import java.util.*;`. After the loop, positions at or after `target` hold the values that are at least the kth largest, which also gives top `k` elements in unspecified order in `O(n)` expected time.

## Decision guide

| Situation | Best choice | Reason |
|-----------|-------------|--------|
| Static array, one kth value, mutable input | Quickselect | Expected `O(n)`, no extra memory |
| Static array, simplest correct answer | Sort | Least code, `n log n` is usually fine |
| `k` is tiny and `n` is huge | Size-`k` heap | `O(n log k)` with `O(k)` space |
| Data arrives as a stream | Size-`k` heap | Nothing else works without storing everything |
| Many different ranks needed | Sort once | Each rank is a lookup |
| Output must be fully sorted | Sort | A heap would be popped `n` times for the same work |
| Merging `m` sorted inputs | Heap of the current fronts | `O(N log m)` and no full sort |
| Keys are small integers | Counting or bucket sort | `O(n + range)` |
| Items are updated or removed in the middle | Heap with lazy deletion, or a balanced tree | A plain heap cannot update a key |
| Highest frequency elements | Count, then heap or buckets | Buckets reach `O(n)` when counts are bounded by `n` |

## Practical notes

- **Constants.** The built-in sort is heavily optimised, so for modest `n` it often beats a hand-built heap even though its big-O is worse. Choose on the limits in the problem, not on instinct.
- **Stability.** `Arrays.sort` on objects and Python's `sorted` are stable. A heap does not preserve input order among equals.
- **Heaps are not sorted containers.** Reading a heap's backing array does not give sorted order.
- **Memory limits can decide it.** If the statement says the data does not fit in memory, only the heap (or an external sort) applies.
- **Say the trade-off aloud in an interview:** "Sorting is `O(n log n)`. A size-`k` heap is `O(n log k)` and streams. Quickselect is `O(n)` on average but mutates the array."

## Key takeaways

- Sort for simplicity and when you need everything ordered, a size-`k` heap for streams and small `k`, quickselect for one kth value on in-memory data.
- Heap time is `O(n log k)` with `O(k)` memory. Sorting is `O(n log n)`. Quickselect is expected `O(n)`.
- A plain heap cannot update or delete arbitrary items, and a stream rules out sorting.
- Small-integer keys allow counting or bucket sort, which beats all of them.
