---
title: Prefix Sums and Difference Arrays
description: Repeated range sums, exact subarray sums with a hash map, and offline range updates, with an interactive trace and Java.
sidebar:
  order: 3
---

A prefix sum array turns "sum of a range" into a subtraction. A difference array is its inverse, which turns "add to a range" into two point updates.

:::note[Correctness invariant]
Define `P[0] = 0` and `P[i+1] = P[i] + a[i]`. A prior prefix `P[j] = P[i] - k` identifies a subarray ending before `i` with sum `k`. Count prior prefixes before adding the current one.
:::

## When to recognise it

- Many range-sum queries on a static array.
- Counting subarrays with an exact sum, including negative values (a sliding window fails there).
- Many offline range updates followed by one read of the final array.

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

## Java implementation

```java
public static long countSum(int[] a, long k) {
    java.util.Map<Long, Long> counts = new java.util.HashMap<>();
    counts.put(0L, 1L);
    long p = 0, answer = 0;
    for (int x : a) {
        p += x;
        answer += counts.getOrDefault(p - k, 0L);
        counts.merge(p, 1L, Long::sum);
    }
    return answer;
}
```

## Complexity

Expected O(n) time and O(n) space, assuming the prefix arithmetic fits in a `long`. For static range queries, preprocessing is O(n) and each query is O(1).

## Edge cases and pitfalls

- Seed the zero prefix, or subarrays starting at index 0 are missed.
- Query the map before inserting the current prefix.
- Negative values are allowed.
- Use `long` counts.

## Range sums and difference arrays

$$
P[r]-P[l]=\sum_{i=l}^{r-1}a_i
$$

For offline inclusive range updates `[l, r]`, add the delta at `l` and subtract it at `r + 1`. A running sum then reconstructs the cumulative effect.

```java
public static long[] applyUpdates(int n, int[][] updates) {
    long[] diff = new long[n + 1], out = new long[n];
    for (int[] u : updates) {
        diff[u[0]] += u[2];
        diff[u[1] + 1] -= u[2];
    }
    long running = 0;
    for (int i = 0; i < n; i++) {
        running += diff[i];
        out[i] = running;
    }
    return out;
}
```

Assumes valid inclusive indices and an initially zero array. O(n + q) time, O(n) auxiliary space. Example: `n = 4` and an update of `[1, 2]` by 5 produces `[0, 5, 5, 0]`.

## LeetCode connections

- Subarray Sum Equals K (560)
- Range Sum Query, Immutable (303)
- Corporate Flight Bookings (1109)
