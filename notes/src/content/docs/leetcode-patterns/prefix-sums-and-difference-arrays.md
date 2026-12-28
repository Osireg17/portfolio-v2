---
title: Prefix Sums and Difference Arrays
description: "Range sums, 2D prefix sums, exact and divisibility subarray counts with a hash map, and offline range updates with difference arrays, with an interactive trace, Java and Python."
sidebar:
  order: 3
---

A prefix sum array turns "sum of a range" into a subtraction. A difference array is its inverse, which turns "add to a range" into two point updates. Together they handle most "many ranges over a fixed array" questions in `O(n + q)`.

:::note[Correctness invariant]
Define `P[0] = 0` and `P[i+1] = P[i] + a[i]`, so `P[i]` is the sum of the first `i` elements. Then the sum of `a[l..r]` is `P[r+1] - P[l]`. A subarray ending at `i` has sum `k` exactly when some earlier prefix equals `P[i+1] - k`, so counting such earlier prefixes (before adding the current one) counts the subarrays.
:::

## When to recognise it

- Many range-sum queries on a static array.
- Counting or finding subarrays with an exact sum, including negative values (a sliding window fails there).
- A sum condition on remainders: "divisible by `k`", "sum modulo `k` equals ...".
- Balance problems: equal numbers of 0s and 1s, equal counts of two letters (map each element to `+1` or `-1`).
- Many offline range updates ("add `v` to `[l, r]`") followed by one read of the final array.
- Sums over a rectangle in a grid (2D prefix sums).
- "Product of everything except `a[i]`" and similar left-and-right decompositions.

## When to use something else

- **Values are non-negative and you want the longest or shortest window.** A [sliding window](/notes/leetcode-patterns/sliding-window/) uses `O(1)` space. See [Sliding Window or Prefix Sum?](/notes/leetcode-patterns/sliding-window-vs-prefix-sums/).
- **The array changes between queries.** A static prefix array goes stale after each update. Use a [Fenwick tree](/notes/dsa/data-structures/advanced/fenwick-trees/) or [segment tree](/notes/dsa/data-structures/advanced/segment-trees/), which support point updates and range sums in `O(log n)`.
- **The aggregate is not invertible,** such as a maximum, minimum or gcd. Subtraction does not undo it, so use a [sparse table](/notes/dsa/data-structures/advanced/sparse-tables/), segment tree or monotonic structure.
- **Updates and queries are interleaved.** A difference array applies updates only when you read the result at the end (offline). For online updates and queries, use a Fenwick tree with range update.
- **The question is about subsequences,** not contiguous ranges.

## How to derive it

1. **Build the prefix array** with a leading zero: `P[0] = 0`, `P[i+1] = P[i] + a[i]`. The leading zero is what lets a range that starts at index 0 work without special cases.
2. **Answer a range query** as `P[r+1] - P[l]` (inclusive `l` to `r`).
3. **For an exact-sum count,** keep a map from prefix value to how many times it has occurred, seeded with `{0: 1}`. At each element, add `map[P - k]` to the answer, **then** record the current prefix.
4. **For a remainder condition,** store prefixes modulo `k`. Two equal remainders mean the sum between them is divisible by `k`.
5. **For a balance condition,** map each element to `+1` or `-1` and store the **first** index of each running total. The same total at two positions means the stretch between them balances.
6. **For range updates,** add the value at `l` and subtract it at `r + 1` in a difference array, then take a running sum to rebuild the array.

## Worked example

`[1, -1, 1]`, `k = 1`. The prefix sums are `0, 1, 0, 1`.

| Element | Prefix | Earlier prefix needed (prefix − k) | Subarrays added |
|---------|--------|-----------------------------------|-----------------|
| 1 | 1 | 0 (seen once) | 1 |
| −1 | 0 | −1 (never seen) | 0 |
| 1 | 1 | 0 (seen twice) | 2 |

Total: 3.

## Interactive visualisation

Watch the prefix sums build while a hash map remembers every prefix seen so far. Each new prefix looks up the earlier prefix it would need to make a sum of k, and a second mode shows how a difference array turns range updates into two edits each. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/prefix-sums-and-difference-arrays/walkthrough.html" title="prefix sums and difference arrays walkthrough" loading="lazy" allowfullscreen style="height:960px"></iframe>

The code below assumes `import java.util.*;` in Java and `from collections import defaultdict` in Python.

## Static range sums

```java
static class NumArray {
    private final long[] p;                              // p[i] = sum of the first i elements
    NumArray(int[] a) {
        p = new long[a.length + 1];
        for (int i = 0; i < a.length; i++) p[i + 1] = p[i] + a[i];
    }
    long sumRange(int l, int r) { return p[r + 1] - p[l]; }   // inclusive l..r
}
```

```python
class NumArray:
    def __init__(self, a):
        self.p = [0]                                  # p[i] = sum of the first i elements
        for x in a:
            self.p.append(self.p[-1] + x)

    def sum_range(self, l, r):                        # inclusive l..r
        return self.p[r + 1] - self.p[l]
```

`O(n)` to build, `O(1)` per query, `O(n)` space.

## 2D prefix sums

`P[i][j]` is the sum of the rectangle from the top-left corner to just before row `i` and column `j`. A rectangle query uses inclusion and exclusion: add the big corner, subtract the two strips, and add back the overlap that was subtracted twice.

```java
static class NumMatrix {
    private final int[][] p;
    NumMatrix(int[][] m) {
        int R = m.length, C = m[0].length;
        p = new int[R + 1][C + 1];
        for (int i = 0; i < R; i++)
            for (int j = 0; j < C; j++)
                p[i + 1][j + 1] = m[i][j] + p[i][j + 1] + p[i + 1][j] - p[i][j];
    }
    int sumRegion(int r1, int c1, int r2, int c2) {      // inclusive corners
        return p[r2 + 1][c2 + 1] - p[r1][c2 + 1] - p[r2 + 1][c1] + p[r1][c1];
    }
}
```

```python
class NumMatrix:
    def __init__(self, m):
        R, C = len(m), len(m[0])
        self.p = [[0] * (C + 1) for _ in range(R + 1)]
        for i in range(R):
            for j in range(C):
                self.p[i + 1][j + 1] = (m[i][j] + self.p[i][j + 1]
                                        + self.p[i + 1][j] - self.p[i][j])

    def sum_region(self, r1, c1, r2, c2):                # inclusive corners
        p = self.p
        return p[r2 + 1][c2 + 1] - p[r1][c2 + 1] - p[r2 + 1][c1] + p[r1][c1]
```

`O(R · C)` to build and `O(1)` per rectangle.

## Exact subarray sums with a hash map

```java
static long countSum(int[] a, long k) {
    Map<Long, Long> counts = new HashMap<>();
    counts.put(0L, 1L);                                  // the empty prefix
    long p = 0, answer = 0;
    for (int x : a) {
        p += x;
        answer += counts.getOrDefault(p - k, 0L);        // earlier prefixes that complete a sum of k
        counts.merge(p, 1L, Long::sum);                  // record this prefix after the lookup
    }
    return answer;
}
```

```python
def count_sum(a, k):
    seen = defaultdict(int)
    seen[0] = 1                                           # the empty prefix
    p = ans = 0
    for x in a:
        p += x
        ans += seen[p - k]                                # earlier prefixes that complete a sum of k
        seen[p] += 1                                      # record this prefix after the lookup
    return ans
```

Expected `O(n)` time and `O(n)` space, assuming the prefix arithmetic fits in a `long`. Seeding `{0: 1}` counts subarrays that start at index 0. Looking up before inserting avoids counting an empty subarray when `k = 0`.

## Remainder conditions: subarrays divisible by `k`

If two prefixes have the same remainder modulo `k`, the elements between them sum to a multiple of `k`. Count pairs of equal remainders. Negative numbers need the remainder normalised to `0..k-1`.

```java
static long divisibleByK(int[] a, int k) {
    long[] seen = new long[k];
    seen[0] = 1;                                         // the empty prefix has remainder 0
    int p = 0;
    long ans = 0;
    for (int x : a) {
        p = ((p + x) % k + k) % k;                       // normalise negative remainders
        ans += seen[p]++;                                // earlier prefixes with the same remainder
    }
    return ans;
}
```

```python
def divisible_by_k(a, k):
    seen = defaultdict(int)
    seen[0] = 1                                           # the empty prefix has remainder 0
    p = ans = 0
    for x in a:
        p = (p + x) % k                                   # Python's % is already non-negative here
        ans += seen[p]                                    # earlier prefixes with the same remainder
        seen[p] += 1
    return ans
```

The same idea with remainders solves "continuous subarray sum that is a multiple of `k`" (store the **first** index of each remainder and require a gap of at least 2).

## Balance problems: equal numbers of 0s and 1s

Treat each 1 as `+1` and each 0 as `-1`. A stretch with equal counts has a net sum of zero, so the longest one is the largest gap between two equal running totals. Store only the **first** index of each total.

```java
static int findMaxLength(int[] a) {
    Map<Integer, Integer> first = new HashMap<>();
    first.put(0, -1);                                    // a balance of 0 before the array starts
    int bal = 0, best = 0;
    for (int i = 0; i < a.length; i++) {
        bal += a[i] == 1 ? 1 : -1;
        if (first.containsKey(bal)) best = Math.max(best, i - first.get(bal));
        else first.put(bal, i);                          // keep the earliest index for the longest stretch
    }
    return best;
}
```

```python
def find_max_length(a):
    first = {0: -1}                                       # a balance of 0 before the array starts
    bal = best = 0
    for i, x in enumerate(a):
        bal += 1 if x == 1 else -1
        if bal in first:
            best = max(best, i - first[bal])
        else:
            first[bal] = i                                # keep the earliest index for the longest stretch
    return best
```

## Prefix and suffix products

The same left-to-right and right-to-left idea works for products, without division (Product of Array Except Self).

```java
static int[] productExceptSelf(int[] a) {
    int n = a.length;
    int[] out = new int[n];
    int left = 1;
    for (int i = 0; i < n; i++) { out[i] = left; left *= a[i]; }       // product of everything to the left
    int right = 1;
    for (int i = n - 1; i >= 0; i--) { out[i] *= right; right *= a[i]; }   // times everything to the right
    return out;
}
```

```python
def product_except_self(a):
    n = len(a)
    out = [1] * n
    left = 1
    for i in range(n):
        out[i] = left                                     # product of everything to the left
        left *= a[i]
    right = 1
    for i in range(n - 1, -1, -1):
        out[i] *= right                                   # times everything to the right
        right *= a[i]
    return out
```

## Difference arrays: offline range updates

For inclusive range updates `[l, r]` by `v`, add `v` at `l` and subtract it at `r + 1`. A running sum then reconstructs the cumulative effect.

$$
P[r]-P[l]=\sum_{i=l}^{r-1}a_i
$$

```java
static long[] applyUpdates(int n, int[][] updates) {          // each update is {l, r, v}
    long[] diff = new long[n + 1], out = new long[n];
    for (int[] u : updates) {
        diff[u[0]] += u[2];
        diff[u[1] + 1] -= u[2];                               // the extra slot absorbs r + 1 = n
    }
    long running = 0;
    for (int i = 0; i < n; i++) {
        running += diff[i];
        out[i] = running;
    }
    return out;
}
```

```python
def apply_updates(n, updates):                                # each update is (l, r, v)
    diff = [0] * (n + 1)                                      # the extra slot absorbs r + 1 = n
    for l, r, v in updates:
        diff[l] += v
        diff[r + 1] -= v
    out, run = [], 0
    for i in range(n):
        run += diff[i]
        out.append(run)
    return out
```

Assumes valid inclusive indices and an initially zero array. `O(n + q)` time, `O(n)` auxiliary space. Example: `n = 4` and an update of `[1, 2]` by 5 produces `[0, 5, 5, 0]`.

**Car Pooling** is a difference array over time: add passengers at the pickup point, subtract at the drop-off, and check the running total never exceeds the capacity.

```java
static boolean carPooling(int[][] trips, int capacity) {      // each trip is {passengers, from, to}
    int[] diff = new int[1002];                               // stops are at most 1000
    for (int[] t : trips) { diff[t[1]] += t[0]; diff[t[2]] -= t[0]; }   // people leave before the drop-off stop
    int cur = 0;
    for (int d : diff) {
        cur += d;
        if (cur > capacity) return false;
    }
    return true;
}
```

```python
def car_pooling(trips, capacity):                             # each trip is (passengers, from, to)
    diff = [0] * 1002                                         # stops are at most 1000
    for p, s, e in trips:
        diff[s] += p
        diff[e] -= p                                          # people leave before the drop-off stop
    cur = 0
    for d in diff:
        cur += d
        if cur > capacity:
            return False
    return True
```

## Complexity

| Task | Build | Per query or update |
|------|-------|---------------------|
| 1D range sum | `O(n)` | `O(1)` |
| 2D range sum | `O(R · C)` | `O(1)` |
| Count subarrays with sum `k` | `O(n)` expected | One pass, `O(1)` per element |
| Offline range updates | `O(q)` | Rebuild once in `O(n)` |

Space is `O(n)` for the prefix array or the hash map, and `O(R · C)` in 2D. Hash operations are expected `O(1)` and rely on the keys hashing well.

## Edge cases and pitfalls

- **Seed the zero prefix,** or subarrays starting at index 0 are missed.
- **Query the map before inserting the current prefix.** Otherwise `k = 0` counts an empty subarray.
- **Off-by-one in ranges.** With a leading zero, `sum(l..r) = P[r+1] - P[l]`. Pick one convention and write it in a comment.
- **Overflow.** Prefix sums and counts can exceed `int`. Use `long`, and for products or large counts consider the stated modulus.
- **Negative remainders.** In Java, `%` can be negative: normalise with `((p % k) + k) % k`. Python's `%` is already non-negative for positive `k`.
- **Difference arrays need the extra slot** at index `n`, or an update ending at the last index is out of bounds.
- **Static data only.** If values change between queries, the prefix array is stale: use a Fenwick tree.
- **Longest versus counting.** For the longest stretch, store the first index of each prefix. For the count, store how many times it occurred.
- **Updates are inclusive on both ends.** Subtract at `r + 1`, not `r`.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 303 | [Range Sum Query - Immutable](https://leetcode.com/problems/range-sum-query-immutable/) | Easy | The prefix array with a leading zero. |
| Fundamentals | 724 | [Find Pivot Index](https://leetcode.com/problems/find-pivot-index/) | Easy | Left sum equals total minus left minus the element. |
| Fundamentals | 1480 | [Running Sum of 1d Array](https://leetcode.com/problems/running-sum-of-1d-array/) | Easy | Building the prefix array itself. |
| Fundamentals | 238 | [Product of Array Except Self](https://leetcode.com/problems/product-of-array-except-self/) | Medium | Left and right products without division. |
| Intermediate | 560 | [Subarray Sum Equals K](https://leetcode.com/problems/subarray-sum-equals-k/) | Medium | Prefix sums with a hash map, negatives allowed. |
| Intermediate | 974 | [Subarray Sums Divisible by K](https://leetcode.com/problems/subarray-sums-divisible-by-k/) | Medium | Prefix remainders, normalised. |
| Intermediate | 525 | [Contiguous Array](https://leetcode.com/problems/contiguous-array/) | Medium | A balance of `+1` and `-1` with first indices. |
| Intermediate | 523 | [Continuous Subarray Sum](https://leetcode.com/problems/continuous-subarray-sum/) | Medium | Remainders with a minimum length of 2. |
| Intermediate | 304 | [Range Sum Query 2D - Immutable](https://leetcode.com/problems/range-sum-query-2d-immutable/) | Medium | Inclusion and exclusion on a grid. |
| Intermediate | 1109 | [Corporate Flight Bookings](https://leetcode.com/problems/corporate-flight-bookings/) | Medium | The difference array, 1-indexed. |
| Intermediate | 1094 | [Car Pooling](https://leetcode.com/problems/car-pooling/) | Medium | A difference array over time. |
| Advanced | 437 | [Path Sum III](https://leetcode.com/problems/path-sum-iii/) | Medium | Prefix sums along a tree path, undone on the way back up. |
| Advanced | 1074 | [Number of Submatrices That Sum to Target](https://leetcode.com/problems/number-of-submatrices-that-sum-to-target/) | Hard | Fix two rows, then run the 1D exact-sum count. |
| Advanced | 862 | [Shortest Subarray with Sum at Least K](https://leetcode.com/problems/shortest-subarray-with-sum-at-least-k/) | Hard | Negatives with a minimum length: prefix sums plus a [monotonic deque](/notes/leetcode-patterns/monotonic-deque/). |
| Advanced | 2132 | [Stamping the Grid](https://leetcode.com/problems/stamping-the-grid/) | Hard | 2D prefix sums for checks and a 2D difference array for coverage. |

## Key takeaways

- With a leading zero, `sum(l..r) = P[r+1] - P[l]`. Seed `{0: 1}` and look up before inserting.
- Exact sums use a hash map from prefix to count. Remainder and balance conditions use the same idea with remainders and `+1/-1` totals.
- A difference array makes a range update two point edits, rebuilt by one running sum.
- Prefix sums need an invertible aggregate (sums, counts, XOR) and static data.
