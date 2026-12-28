---
title: Merge Sort
description: "Divide, sort the halves and merge: top-down and bottom-up merge sort, why it is O(n log n) and stable, and counting inversions, with Java, Python and a step-through walkthrough."
sidebar:
  order: 2
---

**Merge sort** splits the array in half, sorts each half, and **merges** the two sorted halves. It takes `O(n log n)` on every input and keeps equal elements in their original order. The price is a second array of size `n`.

:::note[The merge step]
Given two sorted runs, repeatedly take the smaller of their two front elements. When they are equal, take the one from the **left** run. That single rule makes the sort stable.
:::

## At a glance

| | |
|---|---|
| Time, every case | `O(n log n)` |
| Extra space | `O(n)` for the buffer, plus `O(log n)` recursion top-down |
| Stable | Yes |
| In place | No |

## Top-down and bottom-up

**Top-down** is recursive: sort the left half, sort the right half, merge. A run of one element is already sorted.

```text
          5 2 4 7 1 3
      5 2 4          7 1 3           split
    5     2 4      7     1 3
        2     4        1     3
          2 4            1 3         merge
      2 4 5            1 3 7
          1 2 3 4 5 7
```

**Bottom-up** skips the splitting. It merges neighbouring runs of length `1`, then `2`, then `4`, until one run covers the array. It needs no recursion, and the idea carries over to sorting data too large for memory.

## Implementation

Both modify the array or list passed in and reuse one auxiliary buffer of size `n`. Java copies runs into it without allocating anything else. Python's `a[lo:hi]` also makes a temporary list on each merge, so extra space stays `O(n)`. Java's version has no imports.

```java
final class MergeSort {
    static void sort(int[] a) {                         // top-down
        sort(a, new int[a.length], 0, a.length);
    }

    private static void sort(int[] a, int[] aux, int lo, int hi) {   // sorts a[lo..hi)
        if (hi - lo < 2) return;
        int mid = lo + (hi - lo) / 2;
        sort(a, aux, lo, mid);
        sort(a, aux, mid, hi);
        merge(a, aux, lo, mid, hi);
    }

    static void sortBottomUp(int[] a) {
        int n = a.length;
        int[] aux = new int[n];
        for (long width = 1; width < n; width *= 2)          // long: doubling an int can overflow
            for (long lo = 0; lo < n - width; lo += 2 * width)
                merge(a, aux, (int) lo, (int) (lo + width), (int) Math.min(lo + 2 * width, n));
    }

    // Merges sorted a[lo..mid) and a[mid..hi). Returns how many inversions lay across them.
    private static long merge(int[] a, int[] aux, int lo, int mid, int hi) {
        System.arraycopy(a, lo, aux, lo, hi - lo);
        int i = lo, j = mid;
        long inversions = 0;
        for (int k = lo; k < hi; k++) {
            if (i == mid) a[k] = aux[j++];
            else if (j == hi) a[k] = aux[i++];
            else if (aux[j] < aux[i]) {                 // strictly smaller: ties take the left
                a[k] = aux[j++];
                inversions += mid - i;                  // it jumps every element still on the left
            } else a[k] = aux[i++];
        }
        return inversions;
    }

    static long countInversions(int[] input) {          // leaves the input unchanged
        return count(input.clone(), new int[input.length], 0, input.length);
    }

    private static long count(int[] a, int[] aux, int lo, int hi) {
        if (hi - lo < 2) return 0;
        int mid = lo + (hi - lo) / 2;
        return count(a, aux, lo, mid) + count(a, aux, mid, hi) + merge(a, aux, lo, mid, hi);
    }
}
```

```python
def merge(a, aux, lo, mid, hi):
    """Merge sorted a[lo:mid] and a[mid:hi]; return the number of inversions across them."""
    aux[lo:hi] = a[lo:hi]
    i, j, inversions = lo, mid, 0
    for k in range(lo, hi):
        if i == mid:
            a[k] = aux[j]
            j += 1
        elif j == hi:
            a[k] = aux[i]
            i += 1
        elif aux[j] < aux[i]:                           # strictly smaller: ties take the left
            a[k] = aux[j]
            j += 1
            inversions += mid - i                       # it jumps every element still on the left
        else:
            a[k] = aux[i]
            i += 1
    return inversions


def merge_sort(a):                                      # top-down
    _sort(a, [None] * len(a), 0, len(a))


def _sort(a, aux, lo, hi):                              # sorts a[lo:hi], returns its inversions
    if hi - lo < 2:
        return 0
    mid = (lo + hi) // 2
    return (_sort(a, aux, lo, mid) + _sort(a, aux, mid, hi)
            + merge(a, aux, lo, mid, hi))


def merge_sort_bottom_up(a):
    n, width = len(a), 1
    aux = [None] * n
    while width < n:
        for lo in range(0, n - width, 2 * width):
            merge(a, aux, lo, lo + width, min(lo + 2 * width, n))
        width *= 2


def count_inversions(values):                           # leaves the input unchanged
    a = list(values)
    return _sort(a, [None] * len(a), 0, len(a))
```

<iframe class="viz" src="/notes/viz/merge-sort/walkthrough.html" title="merge sort walkthrough" loading="lazy" allowfullscreen style="height:1100px"></iframe>

## Why it is O(n log n)

Sorting `n` elements means sorting two halves and then doing linear work to merge them:

```text
T(n) = 2 T(n/2) + O(n)
```

There are `⌈lg n⌉` levels of merging, and the runs merged on one level do not overlap, so at most `n` elements take part. That is at most `n` work per level, `O(n log n)` in all. It is the second case of the [Master Theorem](/notes/dsa/foundations/master-theorem/). The number of comparisons is at most `n lg n` for any `n`, and at least `½ n lg n` when `n` is a power of two (Sedgewick and Wayne, Proposition F).

No sort that only compares elements can do better than `Ω(n log n)` in the worst case, so merge sort is optimal in that sense.

## Counting inversions

Counting pairs one by one is `O(n²)`. During a merge, when an element is taken from the right run, it is smaller than **everything still waiting on the left**, so those `mid - i` inversions can be counted in one step. The total is `O(n log n)`. Keep the count in a 64-bit integer: it can reach `n(n - 1)/2`.

## Edge cases and pitfalls

- **Taking from the right on ties.** The result is sorted but not stable.
- **Allocating a buffer in every call.** Allocate once and pass it down.
- **Bottom-up with a ragged end.** The last run may be shorter, so cap `hi` at `n`. A run with no partner is left alone.
- **Very deep recursion.** Not a concern here: the depth is only `lg n`.
- **Inversion overflow.** Use `long`.

## Merge sort or something else

| Need | Choice |
|------|--------|
| Stable `O(n log n)` with a guarantee | Merge sort |
| Sorting a linked list | Merge sort, which needs no buffer there |
| Data too large for memory | External merge sort |
| Little extra memory | [Heapsort](/notes/dsa/data-structures/heaps/binary-heaps/#heapsort) |
| Small or nearly sorted input | [Insertion sort](/notes/dsa/algorithms/sorting/elementary-sorts/) |

## In interviews

| # | Problem | What it tests |
|---|---------|---------------|
| 88 | Merge Sorted Array | The merge step, filling from the back |
| 148 | Sort List | Merge sort on a linked list |
| 23 | Merge k Sorted Lists | Merging many runs |
| 315 | Count of Smaller Numbers After Self | Counting during a merge |
| 493 | Reverse Pairs | The same idea with a different condition |

## Key takeaways

- Split in half, sort each, merge.
- `O(n log n)` on every input, at the cost of an `O(n)` buffer.
- Taking the left element on ties makes it stable.
- The merge can count inversions on the way.

## References

- Sedgewick and Wayne, *Algorithms*, 4th ed.: top-down mergesort and its comparison bound, pp. 272–274; bottom-up mergesort, p. 278.
- CLRS, *Introduction to Algorithms*, 4th ed.: merge sort and divide-and-conquer analysis, pp. 34–44; inversions, Problem 2-4, p. 47.
- Skiena, *The Algorithm Design Manual*: mergesort, pp. 127–129.
