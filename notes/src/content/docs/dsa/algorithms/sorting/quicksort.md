---
title: Quicksort
description: "Partition around a pivot and sort both sides: Lomuto, Hoare and three-way partitioning, random pivots and stack depth, with Java, Python and a step-through walkthrough."
sidebar:
  order: 3
---

**Quicksort** picks one element as the **pivot**, **partitions** the array so that smaller elements come before larger ones, and then sorts each side. All the work happens while splitting, so there is nothing to merge afterwards. It sorts in place and is very fast in practice, but a bad run of pivots makes it quadratic.

:::note[What a partition guarantees]
After partitioning, no element on the left side is larger than any element on the right side. Sorting the two sides separately therefore sorts the whole range.
:::

## At a glance

| | |
|---|---|
| Expected time, random pivot and three-way partition | `O(n log n)` |
| Worst case | `O(n²)` |
| Extra space | `O(log n)` stack, when recursing on the smaller side |
| Stable | No |
| In place | Yes |

## Three ways to partition

| Scheme | How it works | All keys equal |
|--------|--------------|----------------|
| **Lomuto** | One scan. Elements smaller than the pivot are swapped to the front, then the pivot is placed after them | `O(n²)`: one side gets everything |
| **Hoare** | Two pointers move inwards and swap elements that are on the wrong side | `O(n log n)`: the pointers meet in the middle |
| **Three-way** | Splits into smaller, **equal** and larger. The equal block is finished | `O(n)`: one pass |

Lomuto is the easiest to write. Hoare does fewer swaps, but it does **not** leave the pivot in its final place, so the recursion must include the split point on one side. Three-way partitioning, also called the Dutch national flag method, is the safe choice when keys repeat.

## Implementation

`sort` is the version to use: three-way, random pivot, and it recurses only on the smaller side. `lomutoSort` and `hoareSort` show the classic schemes in their simplest recursive form.

```java
import java.util.Random;

final class QuickSort {
    private static final Random random = new Random();

    static void sort(int[] a) {
        sort(a, 0, a.length - 1);
    }

    private static void sort(int[] a, int lo, int hi) {      // sorts a[lo..hi]
        while (lo < hi) {
            int pivot = a[lo + random.nextInt(hi - lo + 1)];
            int lt = lo, i = lo, gt = hi;
            while (i <= gt) {
                if (a[i] < pivot) swap(a, lt++, i++);
                else if (a[i] > pivot) swap(a, i, gt--);
                else i++;
            }
            if (lt - lo < hi - gt) {                         // recurse on the smaller side
                sort(a, lo, lt - 1);
                lo = gt + 1;                                 // and loop on the larger one
            } else {
                sort(a, gt + 1, hi);
                hi = lt - 1;
            }
        }
    }

    static void lomutoSort(int[] a) {
        lomuto(a, 0, a.length - 1);
    }

    private static void lomuto(int[] a, int lo, int hi) {
        if (lo >= hi) return;
        swap(a, lo + random.nextInt(hi - lo + 1), hi);       // random pivot, parked at the end
        int pivot = a[hi], i = lo;
        for (int j = lo; j < hi; j++)
            if (a[j] < pivot) swap(a, i++, j);
        swap(a, i, hi);                                      // the pivot is now in its final place
        lomuto(a, lo, i - 1);
        lomuto(a, i + 1, hi);
    }

    static void hoareSort(int[] a) {
        hoare(a, 0, a.length - 1);
    }

    private static void hoare(int[] a, int lo, int hi) {
        if (lo >= hi) return;
        swap(a, lo, lo + random.nextInt(hi - lo + 1));       // the pivot must start at lo
        int pivot = a[lo], i = lo - 1, j = hi + 1;
        while (true) {
            do i++; while (a[i] < pivot);
            do j--; while (a[j] > pivot);
            if (i >= j) break;
            swap(a, i, j);
        }
        hoare(a, lo, j);                                     // j belongs to the left side
        hoare(a, j + 1, hi);
    }

    private static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
}
```

```python
import random


def quick_sort(a):
    _sort(a, 0, len(a) - 1)


def _sort(a, lo, hi):                                       # sorts a[lo..hi]
    while lo < hi:
        pivot = a[random.randint(lo, hi)]
        lt, i, gt = lo, lo, hi
        while i <= gt:
            if a[i] < pivot:
                a[lt], a[i] = a[i], a[lt]
                lt, i = lt + 1, i + 1
            elif a[i] > pivot:
                a[i], a[gt] = a[gt], a[i]
                gt -= 1
            else:
                i += 1
        if lt - lo < hi - gt:                               # recurse on the smaller side
            _sort(a, lo, lt - 1)
            lo = gt + 1                                     # and loop on the larger one
        else:
            _sort(a, gt + 1, hi)
            hi = lt - 1


def lomuto_sort(a, lo=0, hi=None):
    if hi is None:
        hi = len(a) - 1
    if lo >= hi:
        return
    p = random.randint(lo, hi)
    a[p], a[hi] = a[hi], a[p]                               # random pivot, parked at the end
    pivot, i = a[hi], lo
    for j in range(lo, hi):
        if a[j] < pivot:
            a[i], a[j] = a[j], a[i]
            i += 1
    a[i], a[hi] = a[hi], a[i]                               # the pivot is now in its final place
    lomuto_sort(a, lo, i - 1)
    lomuto_sort(a, i + 1, hi)


def hoare_sort(a, lo=0, hi=None):
    if hi is None:
        hi = len(a) - 1
    if lo >= hi:
        return
    p = random.randint(lo, hi)
    a[lo], a[p] = a[p], a[lo]                               # the pivot must start at lo
    pivot, i, j = a[lo], lo - 1, hi + 1
    while True:
        i += 1
        while a[i] < pivot:
            i += 1
        j -= 1
        while a[j] > pivot:
            j -= 1
        if i >= j:
            break
        a[i], a[j] = a[j], a[i]
    hoare_sort(a, lo, j)                                    # j belongs to the left side
    hoare_sort(a, j + 1, hi)
```

<iframe class="viz" src="/notes/viz/quicksort/walkthrough.html" title="quicksort walkthrough" loading="lazy" allowfullscreen style="height:960px"></iframe>

## Why it is usually O(n log n)

Partitioning a range costs time proportional to its length. The total depends on how evenly the pivots split:

```text
even splits      T(n) = 2 T(n/2) + O(n)     =  O(n log n)
worst splits     T(n) =   T(n-1) + O(n)     =  O(n²)
```

A random pivot lands in the middle half of the values about half the time, so long runs of bad splits are very unlikely. For distinct keys, the Lomuto variant shown here averages about `2n ln n` key comparisons, or `1.39 n lg n`. The three-way version can compare an element with the pivot twice in one pass, so that constant does not apply to it. The expectation is over the random choices, so no particular input order is bad for distinct keys.

## Stack depth

Recursing on both sides can go `n` calls deep in the worst case. Recursing only on the **smaller** side and looping on the larger one keeps the depth at most `lg n`, because each recursive call gets at most half of the range. This limits the stack, not the running time.

## Edge cases and pitfalls

- **A fixed pivot.** Some input orders, often already sorted ones, then force `O(n²)`. Choose at random.
- **Many equal keys.** Lomuto goes quadratic even with a random pivot. Use three-way partitioning.
- **Hoare with the pivot taken from the end.** With `do i++` and `do j--` as above, the split can fail to shrink the range. Keep the pivot at `lo`.
- **Recursing on `j - 1` after Hoare.** `a[j]` is not necessarily the pivot, so it must stay in the left range.
- **Deep recursion.** `lomutoSort` and `hoareSort` can overflow the stack on unlucky inputs, and Lomuto will on a large array of equal keys.
- **Expecting stability.** Long-distance swaps reorder equal elements.

## Quicksort or something else

| Need | Choice |
|------|--------|
| Fast in-memory sorting of primitives | Quicksort |
| Stable order | [Merge sort](/notes/dsa/algorithms/sorting/merge-sort/) |
| Guaranteed `O(n log n)` with little extra memory | [Heapsort](/notes/dsa/data-structures/heaps/binary-heaps/#heapsort) |
| Only the k-th smallest | [Quickselect](/notes/dsa/algorithms/searching/selection/) |

## In interviews

| # | Problem | What it tests |
|---|---------|---------------|
| 912 | Sort an Array | Writing quicksort that survives sorted and repeated input |
| 75 | Sort Colors | Three-way partitioning |
| 215 | Kth Largest Element in an Array | Partitioning, one side only |
| 905 | Sort Array By Parity | A two-pointer partition |

## Key takeaways

- Partition, then sort each side.
- Random pivot: `O(n log n)` expected. The worst case stays `O(n²)`.
- Use three-way partitioning when keys repeat.
- Recurse on the smaller side to bound the stack.

## References

- Sedgewick and Wayne, *Algorithms*, 4th ed.: quicksort and partitioning, pp. 288–291; performance, pp. 293–295; three-way partitioning, pp. 298–301.
- CLRS, *Introduction to Algorithms*, 4th ed.: quicksort and its randomised form, Chapter 7, from p. 182.
- Skiena, *The Algorithm Design Manual*: quicksort, pp. 130–136.
- Grokking Algorithms: quicksort, Chapter 4, from p. 51.
