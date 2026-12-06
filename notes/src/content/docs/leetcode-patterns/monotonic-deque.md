---
title: Monotonic Deque
description: "Maximum or minimum over a moving window in O(n), plus two-deque windows, prefix-sum deques and DP speed-ups, with an interactive trace, Java and Python."
sidebar:
  order: 8
---

A deque of indices kept in monotonic value order. For a window maximum the values decrease from front to back, so the front is always the maximum of the current window and you read it in `O(1)` instead of rescanning the window. Elements leave from the front when they expire and from the back when a newer element dominates them.

:::note[Correctness invariant]
The deque holds only valid indices (inside the window), in increasing index order and decreasing value order. A newer value that is equal or larger dominates an older smaller-or-equal value: the older one expires first and is never larger, so it can never be the maximum again. The front is therefore the maximum of the window.
:::

## When to recognise it

- The maximum or minimum over every fixed-length window.
- A variable window where the validity test needs the max and the min (largest minus smallest at most a limit).
- A recurrence of the form `dp[i] = x[i] + max(dp[j])` over the previous `k` positions (a DP over a sliding range).
- Shortest or longest subarray under a sum condition when values can be negative (a deque over prefix sums).
- A [sliding window](/notes/leetcode-patterns/sliding-window/) where a running sum is not enough because you need an extreme value that can be evicted.

## When to use something else

- **Only the next greater or smaller element** is needed, with no window expiry. A [monotonic stack](/notes/leetcode-patterns/monotonic-stack/) is simpler.
- **A sum, count or other invertible aggregate.** A plain sliding window or prefix sums suffice.
- **The window needs the kth largest or the median.** A max is easy to maintain, but those need two heaps with lazy deletion or an ordered structure.
- **The window size is not fixed and has no monotone shrinking rule.** Use a heap with lazy deletion, or a segment tree.
- **Small `k`.** A direct scan of each window is simple and may be fast enough.

## How to derive it

1. **Say what the window is** and what you want from it: its maximum, its minimum, or both.
2. **Choose the direction.** A decreasing deque (front is the max) for maximum, an increasing deque for minimum.
3. **Store indices, not values.** You need the index to know when an element expires, and you can read the value with `a[idx]`.
4. **For each new element `i`:**
   1. Remove from the **front** while the front index is outside the window (`front <= i - k`).
   2. Remove from the **back** while the back value is dominated by `a[i]` (`<=` for max).
   3. Push `i` at the back.
5. **Read the answer from the front** once the first full window exists (`i >= k - 1`).
6. **Decide the tie rule.** Removing equal values (`<=`) keeps the deque strictly decreasing and shorter. Keeping them is also valid, but be consistent.

Each index is pushed once and popped at most once, which is why the whole scan is `O(n)` even though there are loops inside the loop.

## Worked example

`[1, 3, 2, 5]`, `k = 2` gives `[3, 3, 5]`:

- Window `[1, 3]`: 3 dominates 1, the front is 3.
- Window `[3, 2]`: 2 is smaller so it joins behind 3, the front is 3.
- Window `[2, 5]`: 3 expires and 5 dominates 2, the front is 5.

## Interactive visualisation

Watch the deque keep the window maximum at its front. Indices that slid out of the window leave from the front, and smaller older values leave from the back before the new index joins. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/monotonic-deque/walkthrough.html" title="monotonic deque walkthrough" loading="lazy" allowfullscreen style="height:900px"></iframe>

The code below assumes `import java.util.*;` in Java and `from collections import deque` in Python.

## Sliding window maximum

```java
static int[] maxWindow(int[] a, int k) {
    if (k < 1 || k > a.length) throw new IllegalArgumentException();
    int[] out = new int[a.length - k + 1];
    Deque<Integer> q = new ArrayDeque<>();                    // indices, values decreasing
    for (int i = 0; i < a.length; i++) {
        while (!q.isEmpty() && q.peekFirst() <= i - k) q.pollFirst();   // expired: outside the window
        while (!q.isEmpty() && a[q.peekLast()] <= a[i]) q.pollLast();   // dominated by the new value
        q.offerLast(i);
        if (i >= k - 1) out[i - k + 1] = a[q.peekFirst()];              // the front is the maximum
    }
    return out;
}
```

```python
def max_window(a, k):
    out = []
    q = deque()                                               # indices, values decreasing
    for i, x in enumerate(a):
        while q and q[0] <= i - k:
            q.popleft()                                       # expired: outside the window
        while q and a[q[-1]] <= x:
            q.pop()                                           # dominated by the new value
        q.append(i)
        if i >= k - 1:
            out.append(a[q[0]])                               # the front is the maximum
    return out
```

`O(n)` time and `O(k)` auxiliary space, excluding the output. For a **minimum**, flip the domination test to `a[q.peekLast()] >= a[i]`.

## Two deques: largest minus smallest at most a limit

Keep a decreasing deque for the maximum and an increasing deque for the minimum of a variable window. When their difference exceeds the limit, advance `left`, and drop a front index only if it has just left the window.

```java
static int longestSubarray(int[] nums, int limit) {
    Deque<Integer> mx = new ArrayDeque<>(), mn = new ArrayDeque<>();   // max: decreasing, min: increasing
    int left = 0, best = 0;
    for (int r = 0; r < nums.length; r++) {
        while (!mx.isEmpty() && nums[mx.peekLast()] <= nums[r]) mx.pollLast();
        mx.offerLast(r);
        while (!mn.isEmpty() && nums[mn.peekLast()] >= nums[r]) mn.pollLast();
        mn.offerLast(r);
        while (nums[mx.peekFirst()] - nums[mn.peekFirst()] > limit) {   // window invalid: shrink
            left++;
            if (mx.peekFirst() < left) mx.pollFirst();
            if (mn.peekFirst() < left) mn.pollFirst();
        }
        best = Math.max(best, r - left + 1);
    }
    return best;
}
```

```python
def longest_subarray(nums, limit):
    mx, mn = deque(), deque()                                 # max: decreasing, min: increasing
    left = best = 0
    for r, x in enumerate(nums):
        while mx and nums[mx[-1]] <= x:
            mx.pop()
        mx.append(r)
        while mn and nums[mn[-1]] >= x:
            mn.pop()
        mn.append(r)
        while nums[mx[0]] - nums[mn[0]] > limit:              # window invalid: shrink
            left += 1
            if mx[0] < left:
                mx.popleft()
            if mn[0] < left:
                mn.popleft()
        best = max(best, r - left + 1)
    return best
```

This is a [sliding window](/notes/leetcode-patterns/sliding-window/) whose validity test needs extremes, which the deques supply in `O(1)`. `O(n)` time.

## Shortest subarray with sum at least `k` (negatives allowed)

A plain window fails with negative numbers. Work on prefix sums `P` instead, and look for the closest earlier index `i` with `P[j] - P[i] >= k`. Keep a deque of indices whose prefix sums are increasing:

- Pop from the **front** while `P[j] - P[front] >= k`. That front gives a valid subarray ending at `j`, and it can never give a shorter one later, so it is consumed.
- Pop from the **back** while `P[back] >= P[j]`. A later start with a smaller or equal prefix is at least as good for every future `j`, and is closer.

```java
static int shortestSubarray(int[] a, int k) {
    int n = a.length;
    long[] p = new long[n + 1];                               // prefix sums, with a leading zero
    for (int i = 0; i < n; i++) p[i + 1] = p[i] + a[i];
    Deque<Integer> q = new ArrayDeque<>();                    // indices, prefix sums increasing
    int best = n + 1;
    for (int j = 0; j <= n; j++) {
        while (!q.isEmpty() && p[j] - p[q.peekFirst()] >= k) best = Math.min(best, j - q.pollFirst());
        while (!q.isEmpty() && p[q.peekLast()] >= p[j]) q.pollLast();
        q.offerLast(j);
    }
    return best <= n ? best : -1;
}
```

```python
def shortest_subarray(a, k):
    n = len(a)
    p = [0] * (n + 1)                                         # prefix sums, with a leading zero
    for i in range(n):
        p[i + 1] = p[i] + a[i]
    q = deque()                                               # indices, prefix sums increasing
    best = n + 1
    for j in range(n + 1):
        while q and p[j] - p[q[0]] >= k:
            best = min(best, j - q.popleft())
        while q and p[q[-1]] >= p[j]:
            q.pop()
        q.append(j)
    return best if best <= n else -1
```

`O(n)` time. This is a good example of the deque combining with [prefix sums](/notes/leetcode-patterns/prefix-sums-and-difference-arrays/). The prefix sums can exceed `int`, hence `long` in Java.

## DP over a sliding range (Jump Game VI)

`dp[i] = nums[i] + max(dp[i - k .. i - 1])`. The inner maximum is exactly a sliding-window maximum over the `dp` array as it is built, so the deque turns an `O(n · k)` DP into `O(n)`.

```java
static int maxResult(int[] nums, int k) {
    int n = nums.length;
    int[] dp = new int[n];
    dp[0] = nums[0];
    Deque<Integer> q = new ArrayDeque<>();                    // indices, dp values decreasing
    q.offerLast(0);
    for (int i = 1; i < n; i++) {
        while (q.peekFirst() < i - k) q.pollFirst();          // too far back to jump from
        dp[i] = nums[i] + dp[q.peekFirst()];                  // best reachable predecessor
        while (!q.isEmpty() && dp[q.peekLast()] <= dp[i]) q.pollLast();
        q.offerLast(i);
    }
    return dp[n - 1];
}
```

```python
def max_result(nums, k):
    n = len(nums)
    dp = [0] * n
    dp[0] = nums[0]
    q = deque([0])                                            # indices, dp values decreasing
    for i in range(1, n):
        while q[0] < i - k:
            q.popleft()                                       # too far back to jump from
        dp[i] = nums[i] + dp[q[0]]                            # best reachable predecessor
        while q and dp[q[-1]] <= dp[i]:
            q.pop()
        q.append(i)
    return dp[-1]
```

The queue never empties inside the loop, because `i - 1` is always within range of `i` and was just pushed. See the [DP page](/notes/leetcode-patterns/dynamic-programming-patterns/) for the general method.

## Deque or heap?

| | Monotonic deque | Heap with lazy deletion |
|---|---|---|
| Window maximum | `O(n)` | `O(n log n)` |
| Needs window expiry | Built in, by index | Skip stale entries when they reach the top |
| Works for a non-sliding "range" | Only if ranges slide forward | Yes |
| Code | A few lines, easy to get subtly wrong | Familiar, a bit slower |

Prefer the deque when the window only moves forward, and the heap when the range is irregular.

## Complexity

`O(n)` time, because each index is added once and removed at most once, so the nested `while` loops total at most `2n` operations. `O(k)` auxiliary space for a window of size `k` (for a variable window or the prefix-sum version, up to `O(n)`), excluding the output.

## Edge cases and pitfalls

- **Expire before reading.** Remove out-of-window indices from the front **before** you report the front.
- **`k = 1`, `k = n`,** equal values, and invalid `k`.
- **Store indices, not values,** or you cannot tell when an element expires.
- **Wrong comparison direction.** `<=` pops equal values for a max-deque, `>=` for a min-deque. Mixing them up yields the wrong extreme.
- **Variable windows:** pop the front only if it equals the index that just left (`front < left`), not unconditionally.
- **Empty deque.** In the DP version the deque is never empty at read time, but in other forms check before `peekFirst`.
- **Overflow** in prefix sums and DP values. Use `long` where sums can grow.
- **Using a deque for a non-sliding query.** The amortised argument relies on indices moving only forward.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 239 | [Sliding Window Maximum](https://leetcode.com/problems/sliding-window-maximum/) | Hard | The core decreasing deque with expiry. |
| Fundamentals | 1438 | [Longest Continuous Subarray With Absolute Diff Less Than or Equal to Limit](https://leetcode.com/problems/longest-continuous-subarray-with-absolute-diff-less-than-or-equal-to-limit/) | Medium | Two deques, max and min. |
| Fundamentals | 643 | [Maximum Average Subarray I](https://leetcode.com/problems/maximum-average-subarray-i/) | Easy | A fixed window with a sum, to see where a deque is not needed. |
| Intermediate | 1696 | [Jump Game VI](https://leetcode.com/problems/jump-game-vi/) | Medium | A DP maximum over the last `k` positions. |
| Intermediate | 1425 | [Constrained Subsequence Sum](https://leetcode.com/problems/constrained-subsequence-sum/) | Hard | The same DP with an option to start fresh. |
| Intermediate | 862 | [Shortest Subarray with Sum at Least K](https://leetcode.com/problems/shortest-subarray-with-sum-at-least-k/) | Hard | A deque over prefix sums, with negatives. |
| Intermediate | 1499 | [Max Value of Equation](https://leetcode.com/problems/max-value-of-equation/) | Hard | Maximise `yi + yj + (xj - xi)` with a deque keyed by `yi - xi`, dropping points too far left. |
| Advanced | 918 | [Maximum Sum Circular Subarray](https://leetcode.com/problems/maximum-sum-circular-subarray/) | Medium | Kadane twice is simplest. A deque over doubled prefix sums is the alternative. |
| Advanced | 2398 | [Maximum Number of Robots Within Budget](https://leetcode.com/problems/maximum-number-of-robots-within-budget/) | Hard | A window validity test using a deque maximum plus a running sum. |

## Key takeaways

- A deque of indices in monotonic value order gives the window maximum (or minimum) at its front in `O(1)`.
- Expire from the front by index, and dominate from the back by value, and each index is handled at most twice.
- Two deques handle a variable window that needs both max and min, and a deque over prefix sums handles negative-value subarray sums.
- The same structure speeds up a DP whose transition is a maximum over the last `k` states.
