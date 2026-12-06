---
title: Sliding Window
description: "Contiguous subarray and substring problems with fixed and variable windows: longest, shortest, at most k distinct, minimum window and anagram checks, with an interactive trace, Java and Python."
sidebar:
  order: 2
---

A window `[left, right]` slides over the input. You update an aggregate as elements enter and leave instead of recomputing it, which turns an `O(n · k)` rescan into `O(n)`. The skill is deciding what the window must satisfy, and when to move each end.

:::note[Correctness invariant]
After the shrink step, the window `[left, right]` is valid, and `left` is the smallest start that keeps it valid for this `right`. This is sound only if validity is monotone: once a window is invalid, adding more elements on the right cannot make it valid again, and removing elements on the left can only help. Because no earlier start can become valid by extending right, `left` never needs to move backwards, so both pointers move forwards `n` times in total.
:::

## When to recognise it

- The question is about a **contiguous** substring or subarray.
- The window length is fixed (`k`), or validity can be maintained as the window grows and shrinks.
- You are asked for the **longest** valid window, the **shortest** window that satisfies a requirement, or the best value over all windows of length `k`.
- The condition depends on counts or a sum of non-negative values: at most `k` distinct, no repeats, all characters of `t` present, sum at least `target`.
- Brute force would check every start and end, giving `O(n²)` or worse.

## When to use something else

- **Values can be negative and the condition is a sum.** Extending can lower the sum, so validity is not monotone. Use [prefix sums with a hash map](/notes/leetcode-patterns/sliding-window-vs-prefix-sums/).
- **The elements need not be contiguous.** That is a subsequence, so use [dynamic programming](/notes/leetcode-patterns/dynamic-programming-patterns/) or greedy.
- **You need the max or min of every fixed-size window.** The aggregate is not removable in `O(1)`, so use a [monotonic deque](/notes/leetcode-patterns/monotonic-deque/).
- **Many range queries on a fixed array.** Use a prefix sum, not a window.
- **A sorted array and a pair condition.** [Two pointers](/notes/leetcode-patterns/two-pointers/) from both ends.

## How to derive it

1. **Decide the window and the question.** Fixed length `k`, longest valid, shortest valid, or count of valid windows.
2. **Choose what to track.** A sum, a set, a frequency map, a count of distinct values, or a number of "missing" characters. It must be updatable in `O(1)` when an element enters or leaves.
3. **Write the validity test** in terms of that tracked state.
4. **Longest valid window:** add the element at `right`, then `while` the window is invalid, remove `s[left]` and advance `left`. Then record `right - left + 1`.
5. **Shortest valid window:** add `right`, then `while` the window **is** valid, record its length, remove `s[left]` and advance `left`.
6. **Fixed window:** add `a[i]`, remove `a[i - k]`, and use the aggregate once the window holds `k` elements.
7. **Counting windows:** for "at most", add `right - left + 1` after shrinking (every start from `left` to `right` is valid). For "exactly `k`", compute `atMost(k) - atMost(k - 1)`.

The two shapes differ only in when the shrink loop runs: while **invalid** for the longest window, and while **valid** for the shortest.

## Worked example

`abca`:

1. Expand `a`, `b`, `c`. The window `abc` is valid, best is 3.
2. The next `a` duplicates the first one. Shrink from the left until it is gone.
3. The window `bca` is valid again. Best stays 3.

## Interactive visualisation

Watch both kinds of window run. The variable window grows on the right and shrinks on the left to stay valid, and the fixed window slides one step at a time, adding the new value and dropping the old one. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/sliding-window/walkthrough.html" title="Sliding window walkthrough" loading="lazy" allowfullscreen style="height:860px"></iframe>

The code below assumes `import java.util.*;` in Java and `from collections import Counter, defaultdict` in Python.

## Longest valid window: no repeated characters

```java
static int longestUnique(String s) {
    Set<Character> seen = new HashSet<>();
    int left = 0, best = 0;
    for (int right = 0; right < s.length(); right++) {
        char c = s.charAt(right);
        while (seen.contains(c)) seen.remove(s.charAt(left++));   // shrink until c is unique again
        seen.add(c);
        best = Math.max(best, right - left + 1);
    }
    return best;
}
```

```python
def longest_unique(s):
    seen = set()
    left = best = 0
    for right, c in enumerate(s):
        while c in seen:
            seen.remove(s[left])                  # shrink until c is unique again
            left += 1
        seen.add(c)
        best = max(best, right - left + 1)
    return best
```

`O(n)` time and `O(min(n, alphabet))` space. A Java `char` is a UTF-16 code unit.

## Fixed-size window

```java
static long maxWindowSum(int[] a, int k) {
    if (k < 1 || k > a.length) throw new IllegalArgumentException();
    long sum = 0;
    for (int i = 0; i < k; i++) sum += a[i];                      // the first window
    long best = sum;
    for (int i = k; i < a.length; i++) {
        sum += (long) a[i] - a[i - k];                            // add the new element, drop the old
        best = Math.max(best, sum);
    }
    return best;
}
```

```python
def max_window_sum(a, k):
    s = sum(a[:k])                                # the first window
    best = s
    for i in range(k, len(a)):
        s += a[i] - a[i - k]                      # add the new element, drop the old
        best = max(best, s)
    return best
```

`O(n)` time and `O(1)` space. Negative values are fine here, because the window length never changes.

## At most `k` distinct characters

Track counts in a map. The window is invalid when it holds more than `k` distinct characters, and a count that reaches zero must be removed so the map size stays equal to the number of distinct characters.

```java
static int atMostKDistinct(String s, int k) {
    Map<Character, Integer> cnt = new HashMap<>();
    int left = 0, best = 0;
    for (int r = 0; r < s.length(); r++) {
        cnt.merge(s.charAt(r), 1, Integer::sum);
        while (cnt.size() > k) {                                   // too many distinct: shrink
            char c = s.charAt(left++);
            if (cnt.merge(c, -1, Integer::sum) == 0) cnt.remove(c);
        }
        best = Math.max(best, r - left + 1);
    }
    return best;
}
```

```python
def at_most_k_distinct(s, k):
    cnt = defaultdict(int)
    left = best = 0
    for r, c in enumerate(s):
        cnt[c] += 1
        while len(cnt) > k:                       # too many distinct: shrink
            cnt[s[left]] -= 1
            if cnt[s[left]] == 0:
                del cnt[s[left]]
            left += 1
        best = max(best, r - left + 1)
    return best
```

## Longest repeating character replacement

A window is valid if `length - (count of its most common letter) <= k`, meaning at most `k` characters need to change. The maximum frequency never needs to decrease: the window only matters when it beats the best so far, which requires a higher maximum, so a stale (too high) `maxf` cannot produce a wrong answer.

```java
static int characterReplacement(String s, int k) {
    int[] cnt = new int[26];
    int left = 0, maxf = 0, best = 0;
    for (int r = 0; r < s.length(); r++) {
        maxf = Math.max(maxf, ++cnt[s.charAt(r) - 'A']);
        while ((r - left + 1) - maxf > k) cnt[s.charAt(left++) - 'A']--;   // too many to replace
        best = Math.max(best, r - left + 1);
    }
    return best;
}
```

```python
def character_replacement(s, k):
    cnt = defaultdict(int)
    left = best = maxf = 0
    for r, c in enumerate(s):
        cnt[c] += 1
        maxf = max(maxf, cnt[c])
        while (r - left + 1) - maxf > k:          # too many to replace
            cnt[s[left]] -= 1
            left += 1
        best = max(best, r - left + 1)
    return best
```

## Shortest valid window: minimum window substring

Count what is still missing. Expand until nothing is missing, then shrink while the window stays valid, recording the shortest. The `need` array goes negative for characters the window holds in excess, which is how the loop knows whether removing a character breaks validity.

```java
static String minWindow(String s, String t) {
    int[] need = new int[128];
    for (char c : t.toCharArray()) need[c]++;
    int missing = t.length(), left = 0, bestLen = Integer.MAX_VALUE, bestStart = 0;
    for (int r = 0; r < s.length(); r++) {
        if (need[s.charAt(r)]-- > 0) missing--;                    // this character was still needed
        while (missing == 0) {                                     // valid: try to shrink
            if (r - left + 1 < bestLen) { bestLen = r - left + 1; bestStart = left; }
            if (++need[s.charAt(left++)] > 0) missing++;           // we removed a needed character
        }
    }
    return bestLen == Integer.MAX_VALUE ? "" : s.substring(bestStart, bestStart + bestLen);
}
```

```python
def min_window(s, t):
    need = Counter(t)
    missing = len(t)
    left = 0
    best_len, best_start = float("inf"), 0
    for r, c in enumerate(s):
        if need[c] > 0:
            missing -= 1                          # this character was still needed
        need[c] -= 1
        while missing == 0:                       # valid: try to shrink
            if r - left + 1 < best_len:
                best_len, best_start = r - left + 1, left
            need[s[left]] += 1
            if need[s[left]] > 0:
                missing += 1                      # we removed a needed character
            left += 1
    return "" if best_len == float("inf") else s[best_start:best_start + best_len]
```

`O(n + |t|)` time. The Java array assumes ASCII characters. Use a map for general Unicode.

## Fixed window with counts: permutation in string

A window of length `|p|` is a permutation of `p` when its character counts equal those of `p`. Keep the difference of counts, and the number of letters whose difference is non-zero, so each step is `O(1)`.

```java
static boolean checkInclusion(String p, String s) {
    int k = p.length();
    if (k > s.length()) return false;
    int[] diff = new int[26];                                      // window count minus needed count
    for (int i = 0; i < k; i++) { diff[p.charAt(i) - 'a']--; diff[s.charAt(i) - 'a']++; }
    int nonzero = 0;
    for (int d : diff) if (d != 0) nonzero++;
    if (nonzero == 0) return true;
    for (int i = k; i < s.length(); i++) {
        int in = s.charAt(i) - 'a', out = s.charAt(i - k) - 'a';
        if (diff[in]++ == 0) nonzero++; else if (diff[in] == 0) nonzero--;
        if (diff[out]-- == 0) nonzero++; else if (diff[out] == 0) nonzero--;
        if (nonzero == 0) return true;
    }
    return false;
}
```

```python
def check_inclusion(p, s):
    k = len(p)
    if k > len(s):
        return False
    need = Counter(p)
    win = Counter(s[:k])
    if win == need:
        return True
    for i in range(k, len(s)):
        win[s[i]] += 1                            # add the new character
        win[s[i - k]] -= 1                        # drop the old one
        if win[s[i - k]] == 0:
            del win[s[i - k]]                     # keep the keys equal to the real contents
        if win == need:
            return True
    return False
```

The Python version compares counters (`O(26)` per step for lowercase letters). The Java version keeps the number of unbalanced letters so the check is `O(1)`.

## Counting windows and "exactly k"

For non-negative values, the number of subarrays with at most `k` of something is found by adding `right - left + 1` after each shrink, since every start between `left` and `right` gives a valid window. For "exactly `k`", subtract two "at most" counts. [Sliding Window or Prefix Sum?](/notes/leetcode-patterns/sliding-window-vs-prefix-sums/) has the code, which also covers shortest subarray with sum at least a target.

## Complexity

Each pointer only moves forward, so each moves at most `n` times: `O(n)` time overall, even with the inner `while`. Space is `O(1)` for a sum, `O(alphabet)` for character counts, and `O(min(n, distinct))` for a set or map. A fixed window costs `O(n)` regardless of `k`, where recomputing each window would cost `O(n · k)`.

## Edge cases and pitfalls

- **Empty input,** a window larger than the input, and `k = 0`.
- **Non-monotone validity.** Negative numbers with a sum condition, or "exactly `k`", break the shrink-while-invalid logic. Use prefix sums or the "at most" difference.
- **Forgetting to remove a zero count** from a map, so `size()` overstates the number of distinct characters.
- **Updating the answer in the wrong place.** For the longest window, update after shrinking. For the shortest, update inside the shrink loop, before removing the element.
- **Off-by-one in length.** The length is `right - left + 1`.
- **Overflow.** Sums of window values can exceed `int`, so use `long`.
- **Unicode.** `char` arrays of size 26 or 128 assume lowercase letters or ASCII, so read the constraints.
- **Moving `left` backwards.** If you feel you need to, the problem is not a sliding-window problem.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 643 | [Maximum Average Subarray I](https://leetcode.com/problems/maximum-average-subarray-i/) | Easy | A fixed window with a running sum. |
| Fundamentals | 121 | [Best Time to Buy and Sell Stock](https://leetcode.com/problems/best-time-to-buy-and-sell-stock/) | Easy | A one-pass window thinking: track the minimum so far. |
| Fundamentals | 3 | [Longest Substring Without Repeating Characters](https://leetcode.com/problems/longest-substring-without-repeating-characters/) | Medium | A variable window with a set. |
| Fundamentals | 209 | [Minimum Size Subarray Sum](https://leetcode.com/problems/minimum-size-subarray-sum/) | Medium | The shortest valid window. |
| Intermediate | 424 | [Longest Repeating Character Replacement](https://leetcode.com/problems/longest-repeating-character-replacement/) | Medium | A validity test using the most frequent letter. |
| Intermediate | 567 | [Permutation in String](https://leetcode.com/problems/permutation-in-string/) | Medium | A fixed window compared by counts. |
| Intermediate | 438 | [Find All Anagrams in a String](https://leetcode.com/problems/find-all-anagrams-in-a-string/) | Medium | The same, collecting every start index. |
| Intermediate | 1004 | [Max Consecutive Ones III](https://leetcode.com/problems/max-consecutive-ones-iii/) | Medium | At most `k` zeros in the window. |
| Intermediate | 904 | [Fruit Into Baskets](https://leetcode.com/problems/fruit-into-baskets/) | Medium | At most two distinct values. |
| Intermediate | 340 | [Longest Substring with At Most K Distinct Characters](https://leetcode.com/problems/longest-substring-with-at-most-k-distinct-characters/) | Medium | Premium. The general at-most-`k` window. |
| Advanced | 76 | [Minimum Window Substring](https://leetcode.com/problems/minimum-window-substring/) | Hard | The "missing" counter and the shortest valid window. |
| Advanced | 992 | [Subarrays with K Different Integers](https://leetcode.com/problems/subarrays-with-k-different-integers/) | Hard | "Exactly `k`" as `atMost(k) - atMost(k - 1)`. |
| Advanced | 930 | [Binary Subarrays With Sum](https://leetcode.com/problems/binary-subarrays-with-sum/) | Medium | Counting windows by the same difference trick. |
| Advanced | 239 | [Sliding Window Maximum](https://leetcode.com/problems/sliding-window-maximum/) | Hard | The aggregate (a maximum) cannot be removed, so use a [monotonic deque](/notes/leetcode-patterns/monotonic-deque/). |
| Advanced | 30 | [Substring with Concatenation of All Words](https://leetcode.com/problems/substring-with-concatenation-of-all-words/) | Hard | A fixed window over word-sized steps. |

## Key takeaways

- The window is valid when its tracked state says so, and `left` only moves forward.
- Longest window: shrink while invalid. Shortest window: record and shrink while valid.
- Validity must be monotone. For sums with negatives or "exactly `k`", switch to prefix sums or "at most" differences.
- Both pointers move at most `n` times, so the whole scan is `O(n)`.
