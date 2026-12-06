---
title: Binary Search Patterns
description: "Lower and upper bound, first and last occurrence, rotated arrays, peaks and binary search on a monotonic answer, with the invariant, an interactive trace, Java and Python."
sidebar:
  order: 5
---

Binary search halves the candidate range each step. It works on sorted data, and on any question where feasibility flips from false to true exactly once (binary search on the answer). The idea is simple, and the bugs are in the details: which half to keep, whether the bounds are inclusive, and what to return when the loop ends.

:::note[Correctness invariant]
Keep a half-open interval `[lo, hi)` of unclassified positions. Everything before `lo` is known to fail the predicate (for example "is below the target"), and everything at or beyond `hi` is known to pass it. The boundary between failing and passing therefore always lies in `[lo, hi]`, and when `lo == hi` it is exactly `lo`.
:::

## When to recognise it

- Sorted data, or first and last occurrence of a value, or the insertion point of a value.
- "Find the minimum `x` such that ...", or "the maximum `x` such that ...", where checking one `x` is easy.
- A yes/no feasibility check that is monotonic: once true, it stays true as the input grows (for example, "can the job finish at this speed?").
- An array that is sorted but rotated, or rises then falls, so a comparison with the middle tells you which side to keep.
- The required time is `O(log n)`, or `n` is so large (`10^9` or more) that you cannot scan.

## When to use something else

- **Unsorted data with no monotonic structure.** Sort it, use a [hash map](/notes/leetcode-patterns/hashing-and-frequency-maps/), or scan.
- **Many queries on a static array.** Sorting once and binary searching each query is fine, but a [prefix sum](/notes/leetcode-patterns/prefix-sums-and-difference-arrays/) may answer the question directly.
- **Two sorted arrays merged, or a pair with a target sum.** [Two pointers](/notes/leetcode-patterns/two-pointers/) is `O(n)` and simpler.
- **The predicate is not monotonic.** If feasibility is true, false, true, binary search silently returns nonsense. Find the structure first (or use a different method).
- **A small range.** If the range has at most a few dozen values, a linear scan is clearer and fast enough.

## How to derive it

1. **State the predicate** `P(i)` that is false for the first part of the range and true for the rest. Searching for a value becomes `P(i) = a[i] >= target`.
2. **Choose the range** `[lo, hi)` that is guaranteed to contain the boundary. The upper end is one past the last candidate, so `hi = n` is the answer when nothing passes.
3. **Loop while `lo < hi`.** Take `mid = lo + (hi - lo) / 2`.
4. **If `P(mid)` is true** the boundary is at `mid` or earlier, so `hi = mid`. **Otherwise** it is later, so `lo = mid + 1`.
5. **Return `lo`.** It is the first index where `P` is true, or `hi` (the end) if none is.
6. **Check the termination:** each step must shrink the range. `hi = mid` and `lo = mid + 1` both do, because `mid < hi`.

Everything else is a choice of predicate. Lower bound uses `a[i] >= t`, upper bound uses `a[i] > t`, last occurrence is the upper bound minus one, and feasibility searches use the problem's own check.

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

The code below assumes `import java.util.*;` in Java. Python needs no imports.

## Lower bound, upper bound and first or last occurrence

Lower bound is the first index with `a[i] >= target`. Upper bound is the first index with `a[i] > target`. The range of equal values is `[lower, upper)`.

```java
static int lowerBound(int[] a, int target) {
    int lo = 0, hi = a.length;
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] < target) lo = mid + 1;       // mid is too small
        else hi = mid;                           // mid might be the answer
    }
    return lo;
}

static int upperBound(int[] a, int target) {
    int lo = 0, hi = a.length;
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] <= target) lo = mid + 1;      // equal values are not past the target
        else hi = mid;
    }
    return lo;
}

static int[] searchRange(int[] a, int target) {
    int l = lowerBound(a, target);
    if (l == a.length || a[l] != target) return new int[]{-1, -1};   // target is absent
    return new int[]{l, upperBound(a, target) - 1};
}
```

```python
def lower_bound(a, target):
    lo, hi = 0, len(a)
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if a[mid] < target:
            lo = mid + 1                          # mid is too small
        else:
            hi = mid                              # mid might be the answer
    return lo


def upper_bound(a, target):
    lo, hi = 0, len(a)
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if a[mid] <= target:
            lo = mid + 1                          # equal values are not past the target
        else:
            hi = mid
    return lo


def search_range(a, target):
    l = lower_bound(a, target)
    if l == len(a) or a[l] != target:
        return [-1, -1]                           # target is absent
    return [l, upper_bound(a, target) - 1]
```

`O(log n)` time, `O(1)` space. In Python the standard library has the same functions as `bisect.bisect_left` and `bisect.bisect_right`. In Java, `Arrays.binarySearch` returns any matching index (not the first), so write the bounds yourself.

## Binary search on the answer

When you are asked for the smallest value that makes something possible, you do not search an array. You search the range of possible answers, using a feasibility check as the predicate. The check must be monotonic: if capacity `c` works, every larger capacity works too.

```java
// Inclusive bounds; hi must be feasible.
static int firstTrue(int lo, int hi, java.util.function.IntPredicate feasible) {
    while (lo < hi) {
        int mid = (int) ((long) lo + ((long) hi - lo) / 2);
        if (feasible.test(mid)) hi = mid;
        else lo = mid + 1;
    }
    return lo;
}
```

```python
def first_true(lo, hi, feasible):                 # inclusive bounds; hi must be feasible
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if feasible(mid):
            hi = mid
        else:
            lo = mid + 1
    return lo
```

Assumes `lo <= hi` and a predicate that goes false, false, …, true, true with a feasible upper bound. Here the range is the closed interval `[lo, hi]` because `hi` itself can be the answer.

**Koko Eating Bananas.** The speed `k` is feasible if the total hours `ceil(p / k)` summed over piles is at most `h`. The range is `1` to the largest pile.

```java
static int minEatingSpeed(int[] piles, int h) {
    int max = 0;
    for (int p : piles) max = Math.max(max, p);
    return firstTrue(1, max, k -> {
        long hours = 0;
        for (int p : piles) hours += (p + k - 1) / k;       // ceil(p / k)
        return hours <= h;
    });
}
```

```python
def min_eating_speed(piles, h):
    return first_true(1, max(piles),
                      lambda k: sum((p + k - 1) // k for p in piles) <= h)   # ceil(p / k)
```

**Capacity to Ship Packages Within D Days.** The capacity is feasible if a greedy left-to-right packing needs at most `days` days. The range is from the heaviest package (anything smaller cannot carry it) to the total weight.

```java
static int shipWithinDays(int[] weights, int days) {
    int lo = 0, hi = 0;
    for (int w : weights) { lo = Math.max(lo, w); hi += w; }
    return firstTrue(lo, hi, cap -> {
        int d = 1, load = 0;
        for (int w : weights) {
            if (load + w > cap) { d++; load = 0; }          // start a new day
            load += w;
        }
        return d <= days;
    });
}
```

```python
def ship_within_days(weights, days):
    def feasible(cap):
        d, load = 1, 0
        for w in weights:
            if load + w > cap:
                d += 1                            # start a new day
                load = 0
            load += w
        return d <= days
    return first_true(max(weights), sum(weights), feasible)
```

Each costs `O(n log R)` for an answer range of size `R`. To find the **largest** value that works (a maximising problem), flip the predicate so it is true for small values, then search for the last true, or search for the first false and subtract one. Square root works the same way: `mySqrt(x)` is the last `m` with `m * m <= x`, which is one less than the first `m` with `m * m > x`.

```java
static int mySqrt(int x) {
    return firstTrue(0, 46341, m -> (long) m * m > x) - 1;   // 46341² overflows int, so compare as long
}
```

```python
def my_sqrt(x):
    return first_true(0, x + 1, lambda m: m * m > x) - 1
```

## Rotated sorted array

After a rotation, one half of any window is still sorted. Decide which half is sorted, check whether the target lies in it, and keep that half or the other one. This version uses a closed interval and `<=`.

```java
static int searchRotated(int[] a, int target) {
    int lo = 0, hi = a.length - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] == target) return mid;
        if (a[lo] <= a[mid]) {                   // the left half is sorted
            if (a[lo] <= target && target < a[mid]) hi = mid - 1;
            else lo = mid + 1;
        } else {                                 // the right half is sorted
            if (a[mid] < target && target <= a[hi]) lo = mid + 1;
            else hi = mid - 1;
        }
    }
    return -1;
}
```

```python
def search_rotated(a, target):
    lo, hi = 0, len(a) - 1
    while lo <= hi:
        mid = lo + (hi - lo) // 2
        if a[mid] == target:
            return mid
        if a[lo] <= a[mid]:                       # the left half is sorted
            if a[lo] <= target < a[mid]:
                hi = mid - 1
            else:
                lo = mid + 1
        else:                                     # the right half is sorted
            if a[mid] < target <= a[hi]:
                lo = mid + 1
            else:
                hi = mid - 1
    return -1
```

This assumes distinct values. With duplicates, `a[lo] == a[mid]` no longer says which half is sorted, so the worst case degrades to `O(n)`. Searching for the **minimum** of a rotated array is a half-open search comparing `a[mid]` with `a[hi]`.

## Peak element

A peak is bigger than its neighbours. If `a[mid] < a[mid + 1]` the array rises at `mid`, so a peak exists to the right. Otherwise one exists at `mid` or to the left. The predicate is "the array does not rise after this index", which is monotonic in this sense.

```java
static int findPeak(int[] a) {
    int lo = 0, hi = a.length - 1;
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] < a[mid + 1]) lo = mid + 1;   // rising: a peak lies to the right
        else hi = mid;                           // falling or flat: a peak is here or to the left
    }
    return lo;
}
```

```python
def find_peak(a):
    lo, hi = 0, len(a) - 1
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if a[mid] < a[mid + 1]:
            lo = mid + 1                          # rising: a peak lies to the right
        else:
            hi = mid                              # falling or flat: a peak is here or to the left
    return lo
```

This relies on neighbours being different, which the original problem guarantees, and treats the ends as `-∞`.

## Which loop form to use

| Form | Loop | Updates | Returns |
|------|------|---------|---------|
| Half-open `[lo, hi)` | `while lo < hi` | `hi = mid` or `lo = mid + 1` | `lo`: the first index that passes |
| Closed `[lo, hi]`, exact match | `while lo <= hi` | `hi = mid - 1` or `lo = mid + 1` | The matching index, or `-1` |
| Closed, boundary on the answer | `while lo < hi` | `hi = mid` or `lo = mid + 1` | `lo` (here `hi` is itself a candidate) |

Pick one form and keep it for the whole function. Mixed conventions cause nearly every infinite loop and off-by-one.

## Complexity

`O(log n)` time and `O(1)` space for a direct search. Searching an answer space costs `O(log R × cost of the check)`, where `R` is the size of the range. With `R` up to `10^9` that is about 30 checks, which is why this beats scanning every candidate.

## Edge cases and pitfalls

- **Empty input** returns `0` for a bound, and `-1` for an exact match. A target larger than everything returns `n`.
- **Never mix closed and half-open conventions in one loop.**
- **Overflow.** Compute `mid` as `lo + (hi - lo) / 2`, not `(lo + hi) / 2`. For ranges near `2^31`, use `long` for the arithmetic and for products such as `m * m`.
- **Infinite loop.** With `lo = mid` instead of `lo = mid + 1`, the range stops shrinking when `hi = lo + 1`. If you must use `lo = mid`, round `mid` up.
- **Non-monotonic predicate.** Test the predicate on small inputs. If the answer flips more than once, binary search is wrong.
- **Wrong search range.** The lower end must not exceed the true answer, and the upper end must be feasible. For shipping, `lo` is the heaviest package, not 1.
- **A check that overflows.** Sum hours as `long`, as in Koko.
- **Duplicates.** `Arrays.binarySearch` and a plain equality test return any matching index. For the first or last, use the bounds.
- **Floating point.** For real-valued answers, loop a fixed number of iterations (for example 100) instead of comparing floats for equality.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 704 | [Binary Search](https://leetcode.com/problems/binary-search/) | Easy | The exact-match loop. |
| Fundamentals | 35 | [Search Insert Position](https://leetcode.com/problems/search-insert-position/) | Easy | Lower bound. |
| Fundamentals | 69 | [Sqrt(x)](https://leetcode.com/problems/sqrtx/) | Easy | A search on the answer with a squared comparison. |
| Fundamentals | 278 | [First Bad Version](https://leetcode.com/problems/first-bad-version/) | Easy | `firstTrue` in its pure form. |
| Intermediate | 34 | [Find First and Last Position of Element in Sorted Array](https://leetcode.com/problems/find-first-and-last-position-of-element-in-sorted-array/) | Medium | Lower and upper bound. |
| Intermediate | 33 | [Search in Rotated Sorted Array](https://leetcode.com/problems/search-in-rotated-sorted-array/) | Medium | Decide which half is sorted. |
| Intermediate | 153 | [Find Minimum in Rotated Sorted Array](https://leetcode.com/problems/find-minimum-in-rotated-sorted-array/) | Medium | Compare with `a[hi]`. |
| Intermediate | 162 | [Find Peak Element](https://leetcode.com/problems/find-peak-element/) | Medium | Slope-based predicate. |
| Intermediate | 875 | [Koko Eating Bananas](https://leetcode.com/problems/koko-eating-bananas/) | Medium | Search on the answer with a ceiling division. |
| Intermediate | 74 | [Search a 2D Matrix](https://leetcode.com/problems/search-a-2d-matrix/) | Medium | Treat the matrix as one flattened sorted array. |
| Intermediate | 1011 | [Capacity To Ship Packages Within D Days](https://leetcode.com/problems/capacity-to-ship-packages-within-d-days/) | Medium | A feasibility check with a greedy pass. |
| Advanced | 410 | [Split Array Largest Sum](https://leetcode.com/problems/split-array-largest-sum/) | Hard | The same shape as shipping, minimising the maximum part. |
| Advanced | 4 | [Median of Two Sorted Arrays](https://leetcode.com/problems/median-of-two-sorted-arrays/) | Hard | Binary search on the partition of the smaller array. |
| Advanced | 378 | [Kth Smallest Element in a Sorted Matrix](https://leetcode.com/problems/kth-smallest-element-in-a-sorted-matrix/) | Medium | Search on the value, counting entries at most `mid`. |
| Advanced | 1482 | [Minimum Number of Days to Make m Bouquets](https://leetcode.com/problems/minimum-number-of-days-to-make-m-bouquets/) | Medium | A monotone check over days. |

## Key takeaways

- State the predicate first, with a clear false-then-true shape, then keep `[lo, hi)` as the unclassified range.
- `hi = mid` when `mid` passes and `lo = mid + 1` when it fails. The answer is `lo`.
- Lower and upper bound give first and last occurrence. A feasibility predicate turns "smallest value that works" into the same loop.
- Check overflow, the initial range and monotonicity. These cause nearly all binary search bugs.
