---
title: Binary Search Patterns
description: Lower bound, first and last occurrence, and binary search on a monotonic answer, with an interactive trace and Java and Python.
sidebar:
  order: 5
---

Binary search halves the candidate range each step. It works on sorted data, and on any question where feasibility flips from false to true exactly once (binary search on the answer).

## Revision

| Recall | Check |
|--------|-------|
| Recognise | Sorted boundary or a monotone yes/no predicate |
| Avoid when | Feasibility can flip more than once, or there is no ordered search domain. |
| Template | `[lo, hi)` lower bound; update `lo=mid+1` or `hi=mid`. |
| Cost | O(log n) / O(1), plus predicate cost |
| Pitfall | Set and preserve one interval convention. |

## Learning

:::note[Correctness invariant]
Keep a half-open interval `[lo, hi)` of unclassified elements. Everything before `lo` is below the target, and everything at or beyond `hi` qualifies. The insertion boundary therefore always lies in `[lo, hi]`.
:::

## When to recognise it

- Sorted data, or first and last occurrence of a value.
- A yes/no feasibility check that is monotonic: once true, it stays true as the input grows (for example, "can the job finish at this speed?").
- You are asked for the minimum value that works, or the maximum value that still works.

### Why the algorithm follows

Choose a false/true boundary and prove the predicate is monotone. Maintain a range that still contains the first true position; each comparison discards one half.

## Worked example

`[1, 2, 2, 4]`, lower bound of `2`:

| `lo` | `hi` | `mid` | `a[mid]` | Decision |
|------|------|-------|----------|----------|
| 0 | 4 | 2 | 2 | not below target, `hi = 2` |
| 0 | 2 | 1 | 2 | not below target, `hi = 1` |
| 0 | 1 | 0 | 1 | below target, `lo = 1` |

`lo == hi == 1`, the first index holding `2`.

## Interactive visualisation

Watch the search range shrink. In lower-bound mode the array is searched for the first value at or above the target, and in search-on-the-answer mode the same loop finds the smallest value that passes a yes/no check. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/binary-search-patterns/walkthrough.html" title="binary search patterns walkthrough" loading="lazy" allowfullscreen style="height:780px"></iframe>

## Java implementation

```java
public static int lowerBound(int[] a, int target) {
    int lo = 0, hi = a.length;
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] < target) lo = mid + 1;
        else hi = mid;
    }
    return lo;
}
```

### Python equivalent

```python
def lower_bound(values, target):
    lo, hi = 0, len(values)
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if values[mid] < target:
            lo = mid + 1
        else:
            hi = mid
    return lo
```

## Complexity

O(log n) time and O(1) space. Searching an answer space costs O(log R × predicate cost) for an integer range of size R.

## Edge cases and pitfalls

- Empty input returns 0, and a target larger than everything returns `n`.
- Never mix closed and half-open conventions in one loop.
- Compute `mid` as `lo + (hi - lo) / 2` to avoid overflow.
- Before searching an answer, test the monotonic claim with a counterexample attempt. A predicate that goes true then false cannot use this template.

## Derive the boundary before coding

Write a yes/no predicate and sketch its values across the ordered domain. For *first true*, keep `hi` on a true result because it may be the first one; discard `mid` and everything before it on false by setting `lo = mid + 1`. The loop stops at the first true index. For *last true*, reverse the predicate direction and choose the upper middle to ensure progress. Check the smallest domain, an all-false domain, and an all-true domain before selecting bounds.

`firstTrue` below requires a known feasible upper bound; if none exists, decide how the caller reports "no solution" before running the search. If an arithmetic feasibility check sums many values, use a wide type for its intermediate totals.

For an exact value in sorted data, `lowerBound(target)` is its first position if that index is in bounds and holds the target. `upperBound(target)` is the first position strictly greater than it, so the last occurrence is `upperBound(target) - 1` after checking that the value exists. Both use the same half-open interval invariant.

### Java implementation: upper bound

```java
public static int upperBound(int[] a, int target) {
    int lo = 0, hi = a.length;
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] <= target) lo = mid + 1;
        else hi = mid;
    }
    return lo;
}
```

### Python equivalent

```python
def upper_bound(values, target):
    lo, hi = 0, len(values)
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if values[mid] <= target:
            lo = mid + 1
        else:
            hi = mid
    return lo
```

## Variant: first true on a monotonic predicate

```java
public static int firstTrue(int lo, int hi, java.util.function.IntPredicate feasible) {
    // Inclusive bounds; hi must be feasible.
    while (lo < hi) {
        int mid = (int) ((long) lo + ((long) hi - lo) / 2);
        if (feasible.test(mid)) hi = mid;
        else lo = mid + 1;
    }
    return lo;
}
```

### Python equivalent

```python
def first_true(lo, hi, feasible):
    # Inclusive bounds; hi must be feasible.
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if feasible(mid):
            hi = mid
        else:
            lo = mid + 1
    return lo
```

Assumes `lo <= hi` and a predicate that goes false, false, …, true, true with a feasible upper bound. The answer stays in the closed interval `[lo, hi]`.

## LeetCode connections

These stages describe a learning progression, not LeetCode’s official difficulty.

### Fundamentals

- Binary Search (704)

### Intermediate

- Find First and Last Position of Element in Sorted Array (34)
- Search in Rotated Sorted Array (33)
- Koko Eating Bananas (875)
- Capacity To Ship Packages Within D Days (1011)

### Advanced

- Median of Two Sorted Arrays (4)
