---
title: Elementary Sorts
description: "Insertion sort, selection sort and shellsort: how each works, what inversions and stability mean, and when a quadratic sort is the right choice, with Java, Python and a step-through walkthrough."
sidebar:
  order: 1
---

The **elementary sorts** are short and need only `O(1)` extra memory. Insertion and selection sort take about `n²` steps in the worst case, and shellsort does better than that with the gaps used here. Insertion sort is the one that is fast on small or nearly sorted data, which is why faster sorts use it for small pieces. Selection sort does the same comparisons whatever the order of the input.

Two words are needed first:

- An **inversion** is a pair of indices `i < j` with `a[i] > a[j]`. A sorted array has none, and a strictly decreasing one has `n(n - 1)/2`.
- A sort is **stable** if elements with equal keys keep their original order.

## At a glance

`n` is the number of elements and `d` the number of inversions.

| Sort | Best | Average | Worst | Stable | Extra space |
|------|------|---------|-------|--------|-------------|
| Insertion | `O(n)` | `O(n²)` | `O(n²)` | Yes | `O(1)` |
| Selection | `O(n²)` | `O(n²)` | `O(n²)` | No | `O(1)` |
| Shellsort (`1, 4, 13, …`) | `O(n log n)` | Not known | `O(n^1.5)` | No | `O(1)` |

## Insertion sort

Keep the left part of the array sorted. Take the next element, shift the larger elements of the sorted part one place right, and drop it into the gap.

Each shift removes exactly one inversion, so the running time is `O(n + d)`. On nearly sorted input `d` is small and insertion sort is close to linear. Its correctness proof by loop invariant is in [Loop Invariants and Correctness](/notes/dsa/foundations/loop-invariants-and-correctness/).

## Selection sort

Find the smallest remaining element and swap it to the front of the unsorted part. It always makes about `n²/2` comparisons, whatever the input, but at most `n - 1` swaps. That suits the rare case where writing is far more expensive than reading.

The long-distance swap is what breaks stability:

```text
2a 2b 1        swap the smallest (1) with the first element
1  2b 2a       the two 2s have changed order
```

## Shellsort

Insertion sort is slow when an element is far from home, because it moves one step at a time. **Shellsort** first sorts elements that are a large **gap** `h` apart, then shrinks the gap. Each pass is an insertion sort with step `h`, and the final pass with `h = 1` is ordinary insertion sort on an array that is by then nearly sorted.

The gaps matter. The sequence `1, 4, 13, 40, …` (each is three times the previous plus one) is simple and works well.

## Implementation

All three sort in place, ascending. Java's version has no imports.

```java
final class ElementarySorts {
    static void insertionSort(int[] a) {
        for (int i = 1; i < a.length; i++) {
            int x = a[i], j = i - 1;
            while (j >= 0 && a[j] > x) {                // strictly greater: equal keys stay in order
                a[j + 1] = a[j];
                j--;
            }
            a[j + 1] = x;
        }
    }

    static void selectionSort(int[] a) {
        for (int i = 0; i < a.length - 1; i++) {
            int min = i;
            for (int j = i + 1; j < a.length; j++)
                if (a[j] < a[min]) min = j;
            int t = a[i];
            a[i] = a[min];
            a[min] = t;
        }
    }

    static void shellSort(int[] a) {
        int n = a.length, h = 1;
        while (h < n / 3) h = 3 * h + 1;                // 1, 4, 13, 40, ...
        for (; h >= 1; h /= 3) {
            for (int i = h; i < n; i++) {
                int x = a[i], j = i - h;
                while (j >= 0 && a[j] > x) {
                    a[j + h] = a[j];
                    j -= h;
                }
                a[j + h] = x;
            }
        }
    }
}
```

```python
def insertion_sort(a):
    for i in range(1, len(a)):
        x, j = a[i], i - 1
        while j >= 0 and a[j] > x:                      # strictly greater: equal keys stay in order
            a[j + 1] = a[j]
            j -= 1
        a[j + 1] = x


def selection_sort(a):
    for i in range(len(a) - 1):
        smallest = i
        for j in range(i + 1, len(a)):
            if a[j] < a[smallest]:
                smallest = j
        a[i], a[smallest] = a[smallest], a[i]


def shell_sort(a):
    n, h = len(a), 1
    while h < n // 3:
        h = 3 * h + 1                                   # 1, 4, 13, 40, ...
    while h >= 1:
        for i in range(h, n):
            x, j = a[i], i - h
            while j >= 0 and a[j] > x:
                a[j + h] = a[j]
                j -= h
            a[j + h] = x
        h //= 3
```

<iframe class="viz" src="/notes/viz/elementary-sorts/walkthrough.html" title="elementary sorts walkthrough" loading="lazy" allowfullscreen style="height:820px"></iframe>

## Where the costs come from

**Selection sort** compares `(n - 1) + (n - 2) + … + 1 = n(n - 1)/2` pairs on every input.

**Insertion sort** shifts once per inversion. With distinct keys in uniformly random order, each pair is inverted with probability one half, so the average is `n(n - 1)/4` shifts, about `n²/4`. Equal keys are never inversions.

**Shellsort** is harder to analyse. With the gaps above, the worst case grows like `n^1.5`. No formula is known for its average, although in practice it is far faster than the other two on large arrays.

## Edge cases and pitfalls

- **`>=` in insertion sort.** It still sorts, but loses stability and does extra work on duplicates.
- **Writing `x` too early.** Hold the element being inserted in a variable while shifting.
- **Assuming selection sort is adaptive.** A sorted array costs as much as a shuffled one.
- **Shellsort without the final gap of 1.** The result is only partly sorted.

## Which sort

| Situation | Choice |
|-----------|--------|
| A handful of elements, or nearly sorted | Insertion sort |
| Writes are very expensive | Selection sort |
| No library, no recursion, medium size | Shellsort |
| Large arrays, stability needed | [Merge sort](/notes/dsa/algorithms/sorting/merge-sort/) |
| Large arrays, in place, worst-case bound | [Heapsort](/notes/dsa/data-structures/heaps/binary-heaps/#heapsort) |

In real programs, call the library sort.

## In interviews

| # | Problem | What it tests |
|---|---------|---------------|
| 147 | Insertion Sort List | Insertion sort with pointers |
| 912 | Sort an Array | Elementary sorts are too slow here, so it shows the limit |

## Key takeaways

- Insertion sort costs `O(n + inversions)`, so it is fast on nearly sorted data.
- Selection sort makes few swaps but always `O(n²)` comparisons.
- Shellsort is insertion sort over shrinking gaps.
- Long-range swaps break stability.

## References

- Sedgewick and Wayne, *Algorithms*, 4th ed.: selection sort, p. 248; insertion sort, pp. 250–252; shellsort, pp. 258–262.
- CLRS, *Introduction to Algorithms*, 4th ed.: insertion sort, pp. 17–24; inversions, Problem 2-4, p. 47.
- Skiena, *The Algorithm Design Manual*: selection sort and insertion sort, pp. 41–43.
- Bhargava, *Grokking Algorithms*: selection sort, pp. 32–33.
