---
title: Hashing and Frequency Maps
description: Membership, complements, grouping, duplicates and counts with a hash map, with an interactive trace and Java.
sidebar:
  order: 4
---

Trade O(n) memory for O(1) lookups. A hash map answers "have I seen this?" and "how many times?" without a second pass or a nested loop.

:::note[Correctness invariant]
Before processing index `i`, the map contains only earlier positions. A complement hit therefore uses two distinct indices.
:::

## When to recognise it

- Membership, complements (Two Sum), duplicates, or counts.
- Grouping items by a computed key (anagrams share a sorted or counted key).
- Any nested loop whose inner loop only checks "does a matching value exist?".

## Worked example

`[3, 3]`, target `6`. Store the first 3 at index 0. At the second 3, the complement 3 is already in the map, giving indices `[0, 1]`.

## Interactive visualisation

Watch the hash map fill as the array is scanned. In Two Sum each value looks for its complement before it is stored, and in the frequency mode one pass counts characters and a second pass finds the first one that appears once. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/hashing-and-frequency-maps/walkthrough.html" title="hashing and frequency maps walkthrough" loading="lazy" allowfullscreen style="height:780px"></iframe>

## Java implementation

```java
public static int[] twoSum(int[] a, int target) {
    java.util.Map<Long, Integer> seen = new java.util.HashMap<>();
    for (int i = 0; i < a.length; i++) {
        long need = (long) target - a[i];
        if (seen.containsKey(need)) return new int[] {seen.get(need), i};
        seen.put((long) a[i], i);
    }
    return new int[0];
}
```

## Complexity

Expected O(n) time and O(n) extra space under suitable hashing.

## Edge cases and pitfalls

- Duplicate values, and no match.
- Overflow when computing the complement, so use `long`.
- Custom keys need `equals` and `hashCode` to agree.

## LeetCode connections

- Two Sum (1)
- Group Anagrams (49)
- Longest Consecutive Sequence (128)
- Valid Anagram (242)
