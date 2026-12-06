---
title: "Sliding Window or Prefix Sum?"
description: "Two ways to answer subarray-sum questions, when each is valid (non-negative values versus any values), and how to choose between them."
sidebar:
  order: 29
---

Both techniques answer questions about contiguous subarrays in `O(n)`, and they look interchangeable on the first example. They are not. A sliding window needs the sum to move in one direction as the window grows or shrinks. A prefix sum with a hash map needs no such property, so it also works when values can be negative.

## The core difference

| | Sliding window | Prefix sum + hash map |
|---|---|---|
| Idea | Two pointers keep a window that satisfies a condition | `sum(i..j) = P[j+1] - P[i]`, so look up an earlier prefix |
| Needs | **Monotonicity**: extending the window never lowers the measure, shrinking never raises it | Nothing about the values |
| Works with negative numbers | No | Yes |
| Space | `O(1)`, or `O(k)` for a frequency map | `O(n)` for the map of prefixes |
| Natural for | Longest or shortest window satisfying a condition; counting windows "at most k" | Count or find subarrays with an exact sum; many range queries |
| Beyond sums | Distinct characters, character counts, any monotone window property | Sums, counts, XOR, parity, remainders modulo `k` |

## Why negative numbers break the window

A window shrinks when its sum becomes too large, and it grows when the sum is too small. That reasoning relies on "adding an element never decreases the sum". With negative values, extending the window can make the sum smaller, and shrinking can make it larger, so there is no safe time to move the left pointer.

Take `[1, -1, 1, 1]` with target `2`. The subarrays with sum 2 are the whole array and the last two elements, so the answer is 2. The window counting method below (at most 2, minus at most 1) returns 1, because "at most" is not monotone once values can be negative. The prefix-sum version returns 2.

## The prefix-sum solution (any values)

Keep the running sum and a map from each prefix value to how often it has occurred. A subarray ending here has sum `k` when an earlier prefix equals `sum - k`.

```java
static int subarraySum(int[] nums, int k) {
    Map<Integer, Integer> seen = new HashMap<>();
    seen.put(0, 1);                                   // the empty prefix
    int sum = 0, count = 0;
    for (int x : nums) {
        sum += x;
        count += seen.getOrDefault(sum - k, 0);       // earlier prefixes that make a subarray with sum k
        seen.merge(sum, 1, Integer::sum);
    }
    return count;
}
```

```python
def subarray_sum(nums, k):
    seen = defaultdict(int)
    seen[0] = 1                                       # the empty prefix
    s = count = 0
    for x in nums:
        s += x
        count += seen[s - k]                          # earlier prefixes that make a subarray with sum k
        seen[s] += 1
    return count
```

Needs `import java.util.*;` and `from collections import defaultdict`. `O(n)` time and space. Counting the prefix **before** inserting the current one is what stops an empty subarray from being counted when `k = 0`.

## The sliding-window solution (non-negative values)

When every value is positive, the sum only grows as the window extends, so the shortest window with sum at least `target` can be found by growing on the right and shrinking on the left.

```java
static int minSubArrayLen(int target, int[] nums) {
    int left = 0, sum = 0, best = Integer.MAX_VALUE;
    for (int r = 0; r < nums.length; r++) {
        sum += nums[r];
        while (sum >= target) {                       // shrink while it still qualifies
            best = Math.min(best, r - left + 1);
            sum -= nums[left++];
        }
    }
    return best == Integer.MAX_VALUE ? 0 : best;
}
```

```python
def min_sub_array_len(target, nums):
    left = s = 0
    best = len(nums) + 1
    for r, x in enumerate(nums):
        s += x
        while s >= target:                            # shrink while it still qualifies
            best = min(best, r - left + 1)
            s -= nums[left]
            left += 1
    return best if best <= len(nums) else 0
```

`O(n)` time and `O(1)` space. This needs positive values and a target of at least 1. With a target of 0, the `while` would shrink past an empty window.

## Counting exact sums with a window

A window can count subarrays with sum **at most** `k`, because that property is monotone. The number of subarrays with sum **exactly** `k` is then `atMost(k) - atMost(k - 1)`. This works for non-negative values, including zeros, and for binary arrays (Binary Subarrays With Sum).

```java
static int atMost(int[] nums, int k) {
    if (k < 0) return 0;
    int left = 0, sum = 0, count = 0;
    for (int r = 0; r < nums.length; r++) {
        sum += nums[r];
        while (sum > k) sum -= nums[left++];
        count += r - left + 1;                        // every subarray ending at r and starting at or after left
    }
    return count;
}
// exactly k = atMost(nums, k) - atMost(nums, k - 1)
```

```python
def at_most(nums, k):
    if k < 0:
        return 0
    left = s = count = 0
    for r, x in enumerate(nums):
        s += x
        while s > k:
            s -= nums[left]
            left += 1
        count += r - left + 1                         # every subarray ending at r and starting at or after left
    return count
# exactly k = at_most(nums, k) - at_most(nums, k - 1)
```

The same trick counts subarrays with exactly `k` distinct values or exactly `k` odd numbers, which a plain window cannot do directly because "exactly" is not monotone.

## How to choose

1. **Can values be negative?** Then use prefix sums with a hash map. A window is invalid.
2. **Is the condition about the contents** (distinct letters, character counts, a repeated element) rather than a sum? Use a window, since prefix sums do not summarise those.
3. **Do you want a longest or shortest window under a monotone rule** with non-negative values? A window is simpler and uses less space.
4. **Do you want the number of subarrays with an exact sum** and the values may be anything? Prefix sums.
5. **Are there many range-sum queries** on a fixed array? Build the prefix array once and answer each in `O(1)`. No window is involved.
6. **Do you need a modulus condition** (divisible by `k`)? Store prefix sums modulo `k` in the map. A window cannot express this.

## Side by side

| Problem | Values | Use | Why |
|---------|--------|-----|-----|
| Minimum Size Subarray Sum (209) | Positive | Window | Monotone: the sum only grows |
| Subarray Sum Equals K (560) | Any | Prefix + map | Negatives break the window |
| Binary Subarrays With Sum (930) | 0 or 1 | Either | Window with `atMost` or prefix + map |
| Longest Substring Without Repeating Characters (3) | Letters | Window | The condition is about contents |
| Continuous Subarray Sum (523) | Non-negative, divisibility | Prefix of remainders | A modulus condition |
| Subarrays With K Different Integers (992) | Integers | Window, `atMost(k) - atMost(k - 1)` | "Exactly" turned into two monotone counts |
| Range Sum Query (303) | Any | Prefix array | Many queries on static data |

## Key takeaways

- A window needs monotonicity: with negative values, use prefix sums and a hash map.
- Prefix sums are the general tool for exact sums and modulus conditions. A window is leaner when it applies.
- "Exactly `k`" can often be written as "at most `k`" minus "at most `k - 1`", which restores monotonicity.
- If the condition is about contents rather than a sum, a window is the usual choice.
