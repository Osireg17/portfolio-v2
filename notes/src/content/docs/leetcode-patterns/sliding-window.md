---
title: Sliding Window
description: Contiguous subarray and substring problems with a fixed or a maintainably valid window, with an interactive trace and Java.
sidebar:
  order: 2
---

A window `[left, right]` slides over the input. You update an aggregate as elements enter and leave instead of recomputing it, which turns an O(n·k) rescan into O(n).

:::note[Correctness invariant]
A fixed window removes exactly the outgoing element. A variable window for the longest unique substring shrinks until all characters are distinct. No earlier invalid start can become valid by extending right.
:::

## When to recognise it

- The question is about a contiguous substring or subarray.
- The window length is fixed, or validity can be maintained as the window grows and shrinks.
- You are asked for the longest, shortest or best such window.

## Worked example

`abca`:

1. Expand `a`, `b`, `c`. The window `abc` is valid, best is 3.
2. The next `a` duplicates the first one. Shrink from the left until it is gone.
3. The window `bca` is valid again. Best stays 3.

## Interactive visualisation

Watch both kinds of window run. The variable window grows on the right and shrinks on the left to stay valid, and the fixed window slides one step at a time, adding the new value and dropping the old one. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/sliding-window/walkthrough.html" title="Sliding window walkthrough" loading="lazy" allowfullscreen style="height:860px"></iframe>

## Java implementation

```java
public static int longestUnique(String s) {
    java.util.Set<Character> seen = new java.util.HashSet<>();
    int left = 0, best = 0;
    for (int right = 0; right < s.length(); right++) {
        char c = s.charAt(right);
        while (seen.contains(c)) {
            seen.remove(s.charAt(left++));
        }
        seen.add(c);
        best = Math.max(best, right - left + 1);
    }
    return best;
}
```

## Complexity

Expected O(n) time and O(min(n, alphabet size)) space. Each pointer moves at most n times. A Java `char` is a UTF-16 code unit.

## Edge cases and pitfalls

- Empty string and strings of one repeated character.
- Negative numbers break many sum-based variable windows, because adding an element no longer only grows the sum.

## Variant: fixed-size window

```java
public static long maxWindowSum(int[] a, int k) {
    if (k < 1 || k > a.length) throw new IllegalArgumentException();
    long sum = 0;
    for (int i = 0; i < k; i++) sum += a[i];
    long best = sum;
    for (int i = k; i < a.length; i++) {
        sum += (long) a[i] - a[i - k];
        best = Math.max(best, sum);
    }
    return best;
}
```

O(n) time and O(1) space. Negative values are fine for fixed-size windows.

The variable-window loop is: add the incoming item, shrink from the left while the window is invalid, then update the best. It fits longest-valid-window problems, not every sliding-window task.

## LeetCode connections

- Longest Substring Without Repeating Characters (3)
- Minimum Window Substring (76)
- Maximum Average Subarray I (643)
