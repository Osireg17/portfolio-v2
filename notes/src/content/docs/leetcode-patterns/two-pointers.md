---
title: Two Pointers
description: "Opposite-end pair search, 3Sum, container with most water, in-place compaction, partitioning and merging with two indices that only move forward, with an interactive trace, Java and Python."
sidebar:
  order: 1
---

Two indices walk an array so that each step rules something out. It turns an `O(n²)` pair search into one `O(n)` pass. Use it for sorted pair search, in-place compaction, partitioning and merging.

:::note[Correctness invariant]
For sorted `a`, if `a[l] + a[r]` is too small, every pair using `l` and any remaining right index is also too small, because `a[r]` is the largest value still available to pair with it. Discard `l`. The mirror argument discards `r` when the sum is too large. Every discarded index is one that cannot be part of any answer, so the answer, if it exists, always lies inside `[l, r]`.
:::

## When to recognise it

- The input is sorted, or sorting it will not break what the question asks for (for example, it asks for values, not original indices).
- You need a pair or triple that meets a sum, difference or distance condition.
- You are maximising or minimising a quantity that depends on the two ends (container area, gap).
- You need to compact, filter, deduplicate or partition an array **in place** with `O(1)` extra space.
- You are merging two sorted sequences, or checking a symmetric property such as a palindrome.
- Start with the brute-force baseline, then check that the input assumptions hold before relying on the invariant.

## When to use something else

- **Unsorted data, and you need original indices.** Sorting loses them. Use a [hash map](/notes/leetcode-patterns/hashing-and-frequency-maps/) of complements, which is `O(n)` without sorting.
- **A contiguous range with a condition on its contents** (distinct characters, sum at most `k`). That is a [sliding window](/notes/leetcode-patterns/sliding-window/), whose two pointers both move right and keep an aggregate.
- **Cycle detection or finding a middle in a linked list.** Use [fast and slow pointers](/notes/leetcode-patterns/fast-and-slow-pointers/).
- **The structure is not monotone in the pointer moves.** If moving a pointer does not provably rule something out, the technique is invalid.
- **Subsequence questions with choices.** Use [dynamic programming](/notes/leetcode-patterns/dynamic-programming-patterns/).

## How to derive it

1. **Pick the shape.** *Opposite ends* (`l` at the start, `r` at the end, moving inward) for pair and area problems. *Same direction* (a reader and a writer) for compaction and filtering. *Three regions* (Dutch national flag) for partitioning.
2. **State what each pointer position means.** For the writer: "everything before `w` is the result so far." For opposite ends: "the answer lies inside `[l, r]`."
3. **Decide the move rule from the invariant.** If the sum is too small, only increasing `l` can help. If the container is limited by the shorter wall, only moving the shorter wall can help.
4. **Prove the discard is safe** with one sentence, as in the invariant above.
5. **Handle duplicates and termination.** Skip repeated values where the problem wants unique results, and stop when the pointers meet (`l < r`) or cross.
6. **Check small inputs:** empty, one element, two elements, all equal.

## Worked example

`[1, 3, 4, 8]`, target `7`:

| Step | `l` | `r` | Sum | Decision |
|------|-----|-----|-----|----------|
| 1 | 0 | 3 | 1 + 8 = 9 | too big, `r--` |
| 2 | 0 | 2 | 1 + 4 = 5 | too small, `l++` |
| 3 | 1 | 2 | 3 + 4 = 7 | found |

## Interactive visualisation

Compare brute force with two pointers on the same input. The highlighted lines are where the code is, the pointers move along the array, and the bracket shows the sum being checked. It plays on its own: pause it, step with the arrows or the slider, switch between Java and Python, try the examples, or edit the input and target.

<iframe class="viz" src="/notes/viz/two-pointers/walkthrough.html" title="Two pointers walkthrough" loading="lazy" allowfullscreen style="height:900px"></iframe>

The code below assumes `import java.util.*;` in Java. Python needs no imports.

## Opposite ends: pair with a target sum

```java
/** Two pointers from opposite ends: find two indices whose values add up to target. */
static int[] twoSumSorted(int[] a, int target) {
    int l = 0, r = a.length - 1;
    while (l < r) {
        long sum = (long) a[l] + a[r];                // long avoids overflow near the int limits
        if (sum == target) return new int[]{l, r};
        if (sum < target) l++;                         // too small: a[l] cannot pair with anything left
        else r--;                                      // too big: a[r] cannot pair with anything left
    }
    return new int[]{-1, -1};
}
```

```python
def two_sum_sorted(a, target):
    l, r = 0, len(a) - 1
    while l < r:
        s = a[l] + a[r]
        if s == target:
            return [l, r]
        if s < target:
            l += 1                                    # too small: a[l] cannot pair with anything left
        else:
            r -= 1                                    # too big: a[r] cannot pair with anything left
    return [-1, -1]
```

`O(n)` time and `O(1)` space after sorting. Requires sorted input.

## 3Sum: fix one, two-pointer the rest

Sort, fix the first value `nums[i]`, and find pairs in the rest that sum to `-nums[i]`. Skip repeated values at every level so each triple appears once.

```java
static List<List<Integer>> threeSum(int[] nums) {
    Arrays.sort(nums);
    List<List<Integer>> out = new ArrayList<>();
    for (int i = 0; i < nums.length - 2; i++) {
        if (i > 0 && nums[i] == nums[i - 1]) continue;       // skip a repeated first value
        int l = i + 1, r = nums.length - 1;
        while (l < r) {
            int s = nums[i] + nums[l] + nums[r];
            if (s < 0) l++;
            else if (s > 0) r--;
            else {
                out.add(List.of(nums[i], nums[l], nums[r]));
                l++; r--;
                while (l < r && nums[l] == nums[l - 1]) l++; // skip repeated second values
                while (l < r && nums[r] == nums[r + 1]) r--; // skip repeated third values
            }
        }
    }
    return out;
}
```

```python
def three_sum(nums):
    nums = sorted(nums)
    out = []
    for i in range(len(nums) - 2):
        if i > 0 and nums[i] == nums[i - 1]:
            continue                                  # skip a repeated first value
        l, r = i + 1, len(nums) - 1
        while l < r:
            s = nums[i] + nums[l] + nums[r]
            if s < 0:
                l += 1
            elif s > 0:
                r -= 1
            else:
                out.append([nums[i], nums[l], nums[r]])
                l += 1
                r -= 1
                while l < r and nums[l] == nums[l - 1]:
                    l += 1                            # skip repeated second values
                while l < r and nums[r] == nums[r + 1]:
                    r -= 1                            # skip repeated third values
    return out
```

`O(n²)` time, which is optimal for the standard approach, and `O(1)` extra space beyond the output and the sort. 4Sum adds one more outer loop, giving `O(n³)`.

## Opposite ends: container with most water

The area is `min(h[l], h[r]) * (r - l)`. Moving the **taller** wall inward can never help: the width shrinks and the height is still capped by the shorter wall. So always move the shorter one.

```java
static int maxArea(int[] h) {
    int l = 0, r = h.length - 1, best = 0;
    while (l < r) {
        best = Math.max(best, Math.min(h[l], h[r]) * (r - l));
        if (h[l] < h[r]) l++; else r--;               // only moving the shorter wall can raise the height
    }
    return best;
}
```

```python
def max_area(h):
    l, r, best = 0, len(h) - 1, 0
    while l < r:
        best = max(best, min(h[l], h[r]) * (r - l))
        if h[l] < h[r]:
            l += 1                                    # only moving the shorter wall can raise the height
        else:
            r -= 1
    return best
```

This one needs no sorting. The invariant is about the shorter wall instead of the sum.

## Same direction: in-place compaction

A reader `r` scans every element, and a writer `w` marks where the next kept element goes. Everything before `w` is the result so far.

```java
/** Removes consecutive duplicates in place from a sorted array and returns the new length. */
static int removeDuplicates(int[] a) {
    if (a.length == 0) return 0;
    int w = 1;                                         // a[0] is always kept
    for (int r = 1; r < a.length; r++)
        if (a[r] != a[w - 1]) a[w++] = a[r];           // a new value: keep it
    return w;
}

/** Moves all zeros to the end, keeping the order of the others. */
static void moveZeroes(int[] a) {
    int w = 0;
    for (int r = 0; r < a.length; r++)
        if (a[r] != 0) { int t = a[w]; a[w++] = a[r]; a[r] = t; }
}
```

```python
def remove_duplicates(a):
    if not a:
        return 0
    w = 1                                             # a[0] is always kept
    for r in range(1, len(a)):
        if a[r] != a[w - 1]:
            a[w] = a[r]                               # a new value: keep it
            w += 1
    return w


def move_zeroes(a):
    w = 0
    for r in range(len(a)):
        if a[r] != 0:
            a[w], a[r] = a[r], a[w]
            w += 1
```

`O(n)` time and `O(1)` space. Both only read ahead of the writer, so overwriting is safe. The unspecified tail after `remove_duplicates` is allowed by the original problem.

## Palindrome check (opposite ends)

```java
static boolean isPalindrome(String s) {
    int l = 0, r = s.length() - 1;
    while (l < r) {
        while (l < r && !Character.isLetterOrDigit(s.charAt(l))) l++;   // skip punctuation
        while (l < r && !Character.isLetterOrDigit(s.charAt(r))) r--;
        if (Character.toLowerCase(s.charAt(l)) != Character.toLowerCase(s.charAt(r))) return false;
        l++; r--;
    }
    return true;
}
```

```python
def is_palindrome(s):
    l, r = 0, len(s) - 1
    while l < r:
        while l < r and not s[l].isalnum():
            l += 1                                    # skip punctuation
        while l < r and not s[r].isalnum():
            r -= 1
        if s[l].lower() != s[r].lower():
            return False
        l += 1
        r -= 1
    return True
```

## Three regions: Dutch national flag (Sort Colors)

Keep three zones: `[0, lo)` are zeros, `[lo, i)` are ones, `(hi, end]` are twos, and `[i, hi]` is unexamined. A zero swaps to the front, a two swaps to the back, and a one is left in place.

```java
static void sortColors(int[] a) {
    int lo = 0, i = 0, hi = a.length - 1;
    while (i <= hi) {
        if (a[i] == 0) { int t = a[lo]; a[lo++] = a[i]; a[i++] = t; }      // zero: swap to the front
        else if (a[i] == 2) { int t = a[hi]; a[hi--] = a[i]; a[i] = t; }   // two: swap to the back, do not advance i
        else i++;
    }
}
```

```python
def sort_colors(a):
    lo, i, hi = 0, 0, len(a) - 1
    while i <= hi:
        if a[i] == 0:
            a[lo], a[i] = a[i], a[lo]                 # zero: swap to the front
            lo += 1
            i += 1
        elif a[i] == 2:
            a[i], a[hi] = a[hi], a[i]                 # two: swap to the back, do not advance i
            hi -= 1
        else:
            i += 1
```

After a swap with `hi`, the element now at `i` is unexamined, so `i` does not advance. After a swap with `lo`, the element that arrives at `i` is a one (everything between `lo` and `i` is a one), so it does advance.

## Merging from the back

To merge `b` into `a` in place, where `a` has spare room at the end, fill from the largest end so nothing unread is overwritten.

```java
static void merge(int[] a, int m, int[] b, int n) {
    int i = m - 1, j = n - 1, k = m + n - 1;
    while (j >= 0) {                                   // once b is used up, a's prefix is already in place
        if (i >= 0 && a[i] > b[j]) a[k--] = a[i--];
        else a[k--] = b[j--];
    }
}
```

```python
def merge(a, m, b, n):
    i, j, k = m - 1, n - 1, m + n - 1
    while j >= 0:                                     # once b is used up, a's prefix is already in place
        if i >= 0 and a[i] > b[j]:
            a[k] = a[i]
            i -= 1
        else:
            a[k] = b[j]
            j -= 1
        k -= 1
```

## Complexity

All the loops above are `O(n)` time because each pointer moves in one direction and never revisits an index. Add `O(n log n)` when sorting is needed first, and 3Sum is `O(n²)` because the inner scan runs for each fixed first element. Space is `O(1)` extra, which is the main advantage over a hash map.

## Edge cases and pitfalls

- **Empty and one-element arrays.** Loops guarded by `l < r` do nothing, and compaction needs the `a.length == 0` check.
- **Using `<=` instead of `<`** in a pair search lets an element pair with itself.
- **Unsorted input** for an opposite-end sum search silently gives wrong answers. Sort first, or use a hash map.
- **Duplicates.** For unique results, skip repeats at each level. Doing it only at one level produces duplicate triples.
- **Which pointer moves on equality.** For a pair search, return. For 3Sum, move both, then skip repeats.
- **Overflow** when adding two `int` values near the limit. Widen to `long`.
- **Overwriting before reading.** Compaction is safe only because the writer never gets ahead of the reader.
- **Not advancing `i` after a swap with `hi`** in the flag partition, and advancing when you should not.
- **Original indices are lost** by sorting. Keep pairs of `(value, index)` if the answer needs them.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 125 | [Valid Palindrome](https://leetcode.com/problems/valid-palindrome/) | Easy | Opposite ends with a skip rule. |
| Fundamentals | 167 | [Two Sum II - Input Array Is Sorted](https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/) | Medium | The core sorted pair search. |
| Fundamentals | 26 | [Remove Duplicates from Sorted Array](https://leetcode.com/problems/remove-duplicates-from-sorted-array/) | Easy | A reader and a writer. |
| Fundamentals | 283 | [Move Zeroes](https://leetcode.com/problems/move-zeroes/) | Easy | In-place stable compaction. |
| Fundamentals | 88 | [Merge Sorted Array](https://leetcode.com/problems/merge-sorted-array/) | Easy | Merging from the back. |
| Intermediate | 11 | [Container With Most Water](https://leetcode.com/problems/container-with-most-water/) | Medium | Moving the shorter wall. |
| Intermediate | 15 | [3Sum](https://leetcode.com/problems/3sum/) | Medium | Fix one, then two pointers, with duplicate skipping. |
| Intermediate | 75 | [Sort Colors](https://leetcode.com/problems/sort-colors/) | Medium | Three regions in one pass. |
| Intermediate | 16 | [3Sum Closest](https://leetcode.com/problems/3sum-closest/) | Medium | Track the closest sum instead of an exact match. |
| Intermediate | 977 | [Squares of a Sorted Array](https://leetcode.com/problems/squares-of-a-sorted-array/) | Easy | Fill the result from the largest end. |
| Intermediate | 680 | [Valid Palindrome II](https://leetcode.com/problems/valid-palindrome-ii/) | Easy | One allowed mismatch: try skipping each side. |
| Advanced | 18 | [4Sum](https://leetcode.com/problems/4sum/) | Medium | Two fixed values, then two pointers, with overflow care. |
| Advanced | 42 | [Trapping Rain Water](https://leetcode.com/problems/trapping-rain-water/) | Hard | Two pointers tracking the left and right maxima. |
| Advanced | 581 | [Shortest Unsorted Continuous Subarray](https://leetcode.com/problems/shortest-unsorted-continuous-subarray/) | Medium | Find the first and last out-of-place positions with running extremes. |
| Advanced | 76 | [Minimum Window Substring](https://leetcode.com/problems/minimum-window-substring/) | Hard | The same-direction form as a [sliding window](/notes/leetcode-patterns/sliding-window/). |

## Key takeaways

- Each pointer move must provably rule out indices that cannot be part of any answer.
- Opposite ends suit sorted pair search and area problems. A reader and writer suit in-place compaction.
- Sort first when the input is unsorted and the answer needs values, not original indices.
- Skip repeated values at every level when the output must be unique.
