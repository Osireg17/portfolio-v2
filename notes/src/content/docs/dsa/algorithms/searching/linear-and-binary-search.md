---
title: Linear and Binary Search
description: "Finding a value in an array: linear search, binary search and its invariant, lower and upper bounds, exponential search, with Java, Python and a step-through walkthrough."
sidebar:
  order: 1
---

**Searching** means finding where a value is in a collection, or learning that it is not there. For an array, the big question is whether it is **sorted**.

- Unsorted: **linear search** looks at elements one by one, in `O(n)`.
- Sorted: **binary search** halves the remaining range at each step, in `O(log n)`.

:::note[The invariant of lower bound]
With a half-open range `[lo, hi)`: every element **before** `lo` is smaller than the target, and every element **from** `hi` onwards is at least the target.
:::

## At a glance

`n` is the number of elements and `p` the position of the answer.

| Search | Needs sorted input | Time |
|--------|--------------------|------|
| Linear | No | `O(n)` |
| Binary | Yes | `O(log n)` |
| Exponential | Yes | `O(log p)` |

All use `O(1)` extra space.

## Linear search

Compare each element with the target until one matches. A miss reads all `n` elements. It is the right tool for an unsorted array searched once, since sorting first would cost `O(n log n)`.

## Binary search

Look at the middle element. If it is too small, the target can only be to its right. Otherwise it is here or to its left. Either way half the range is gone, so about `lg n` comparisons are enough: around 20 for a million elements and 30 for a billion.

The most useful version finds the **lower bound**: the first position whose value is **at least** the target. It answers more questions than a yes-or-no search:

| Question | Answer |
|----------|--------|
| Is `x` present? | The lower bound is inside the array and holds `x` |
| Where should `x` be inserted? | At the lower bound |
| How many copies of `x`? | Upper bound minus lower bound |
| Largest value below `x`? | The element just before the lower bound |

The **upper bound** is the first position whose value is **greater than** the target. The only change in the code is `<` becoming `<=`.

```text
index    0  1  2  3  4  5  6
a        1  3  3  3  6  8  9
lowerBound(3) = 1        upperBound(3) = 4        count = 3
lowerBound(4) = 4        upperBound(4) = 4        count = 0
```

## Exponential search

When the answer is likely to be near the front, or the length is unknown, first find a range by doubling: test positions `0, 1, 3, 7, 15, …` until one holds a value at least the target. Then binary search inside that last gap. The cost depends on where the answer is, `O(log p)`, not on the length of the array.

## Implementation

Arrays are sorted in ascending order, except for linear search. Java's version has no imports.

```java
final class Search {
    static int linearSearch(int[] a, int x) {           // first index of x, or -1
        for (int i = 0; i < a.length; i++)
            if (a[i] == x) return i;
        return -1;
    }

    static int lowerBound(int[] a, int x) {             // first index with a[i] >= x, else a.length
        return lowerBound(a, x, 0, a.length);
    }

    private static int lowerBound(int[] a, int x, int lo, int hi) {
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;               // (lo + hi) / 2 can overflow
            if (a[mid] < x) lo = mid + 1;
            else hi = mid;
        }
        return lo;
    }

    static int upperBound(int[] a, int x) {             // first index with a[i] > x, else a.length
        int lo = 0, hi = a.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (a[mid] <= x) lo = mid + 1;
            else hi = mid;
        }
        return lo;
    }

    static int binarySearch(int[] a, int x) {           // an index of x (the first), or -1
        int i = lowerBound(a, x);
        return i < a.length && a[i] == x ? i : -1;
    }

    static int exponentialSearch(int[] a, int x) {      // same result as lowerBound
        if (a.length == 0 || a[0] >= x) return 0;
        int bound = 1;
        while (bound < a.length && a[bound] < x)
            bound = bound > a.length / 2 ? a.length : bound * 2 + 1;
        return lowerBound(a, x, bound / 2 + 1, Math.min(bound, a.length));
    }
}
```

```python
def linear_search(a, x):                                # first index of x, or -1
    for i, value in enumerate(a):
        if value == x:
            return i
    return -1


def lower_bound(a, x, lo=0, hi=None):                   # first index with a[i] >= x, else len(a)
    if hi is None:
        hi = len(a)
    while lo < hi:
        mid = (lo + hi) // 2
        if a[mid] < x:
            lo = mid + 1
        else:
            hi = mid
    return lo


def upper_bound(a, x):                                  # first index with a[i] > x, else len(a)
    lo, hi = 0, len(a)
    while lo < hi:
        mid = (lo + hi) // 2
        if a[mid] <= x:
            lo = mid + 1
        else:
            hi = mid
    return lo


def binary_search(a, x):                                # an index of x (the first), or -1
    i = lower_bound(a, x)
    return i if i < len(a) and a[i] == x else -1


def exponential_search(a, x):                           # same result as lower_bound
    if not a or a[0] >= x:
        return 0
    bound = 1
    while bound < len(a) and a[bound] < x:
        bound = bound * 2 + 1
    return lower_bound(a, x, bound // 2 + 1, min(bound, len(a)))
```

<iframe class="viz" src="/notes/viz/binary-search/walkthrough.html" title="binary search walkthrough" loading="lazy" allowfullscreen style="height:850px"></iframe>

**Library versions.** Python's `bisect.bisect_left` and `bisect_right` are lower and upper bound. Java's `Arrays.binarySearch` returns **some** matching index, not necessarily the first, and `-(insertion point) - 1` on a miss.

## Why it is logarithmic

Each step keeps at most half of the range. Starting from `n`, the range is empty after `⌊lg n⌋ + 1` halvings. Sorting costs `O(n log n)`, so sorting in order to binary search pays off only when there are many searches: with `q` queries, compare `q · n` with `(n + q) log n`.

Binary search also works without an array. If a yes-or-no question is false up to some point and true from then on, you can search for that point. That is the **binary search on the answer** pattern, covered in [Binary Search Patterns](/notes/leetcode-patterns/binary-search-patterns/).

## Edge cases and pitfalls

- **Unsorted input.** Binary search gives a wrong answer without any error.
- **Midpoint overflow.** Write `lo + (hi - lo) / 2`.
- **A loop that never ends.** With `lo = mid` instead of `mid + 1`, a range of one or two elements can stop shrinking.
- **Mixing conventions.** Pick half-open `[lo, hi)` with `while (lo < hi)`, or closed `[lo, hi]` with `while (lo <= hi)`, and keep every update consistent with it.
- **Duplicates.** A plain "found it, return" search may return any of the copies.
- **Empty array.** Every function here handles it: the bounds are `0`.

## Which search

| Situation | Choice |
|-----------|--------|
| Unsorted, searched once | Linear search |
| Sorted array | Binary search |
| Sorted, answer usually near the front, or length unknown | Exponential search |
| Exact lookups only, many of them | [Hash table](/notes/dsa/data-structures/hashing/separate-chaining/) |
| Sorted order with frequent inserts and deletes | [Balanced search tree](/notes/dsa/data-structures/trees/red-black-trees/) |

## In interviews

| # | Problem | What it tests |
|---|---------|---------------|
| 704 | Binary Search | The basic loop |
| 35 | Search Insert Position | Lower bound |
| 34 | Find First and Last Position of Element in Sorted Array | Lower and upper bound |
| 278 | First Bad Version | Searching a true-or-false boundary |
| 33 | Search in Rotated Sorted Array | Deciding which half is still sorted |

## Key takeaways

- Sorted input turns `O(n)` into `O(log n)`.
- Learn lower bound: presence, insertion point and counting all follow from it.
- State the invariant and keep the range convention consistent.
- `lo + (hi - lo) / 2` avoids overflow.

## References

- Sedgewick and Wayne, *Algorithms*, 4th ed.: binary search, pp. 46–47.
- Skiena, *The Algorithm Design Manual*: binary search, counting occurrences and one-sided binary search, pp. 148–150.
- CLRS, *Introduction to Algorithms*, 4th ed.: binary search, Exercise 2.3-6, p. 44.
- Bhargava, *Grokking Algorithms*: binary search from first principles, pp. 3–10.
