---
title: Two Pointers
description: Sorted pair search, in-place compaction and merging with two indices that only move forward, with an interactive trace and Java and Python.
sidebar:
  order: 1
---

Two indices walk an array so that each step rules something out. It turns an O(n²) pair search into one O(n) pass. Use it for sorted pair search, in-place compaction and merging.

## Revision

| Recall | Check |
|--------|-------|
| Recognise | Sorted pair search or in-place compaction |
| Avoid when | Sorting loses required original indices, or the needed elimination rule is absent. |
| Template | `left < right`; compare using a wide sum; move the eliminated side. |
| Cost | O(n) / O(1) on sorted input |
| Pitfall | Sortedness is the proof, not just an optimisation. |

## Learning

:::note[Correctness invariant]
For sorted `a`, if `a[l] + a[r]` is too small, every pair using `l` and any remaining right index is also too small. Discard `l`. The mirror argument discards `r` when the sum is too large.
:::

## When to recognise it

- The input is sorted, or sorting it will not break what the question asks for (for example, it asks for values, not original indices).
- You need a pair or triple that meets a sum or distance condition.
- You need to compact or filter an array in place with O(1) extra space.
- Start with the brute-force baseline, then check that the input assumptions hold before relying on the invariant.

### Why the algorithm follows

For a sorted pair sum, compare both ends. A small sum rules out the left value with every remaining right value; a large sum rules out the right value. Move only the ruled-out pointer.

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

## Java implementation

```java
/** Two pointers from opposite ends: find two indices whose values add up to target. */
public final class PairSumSorted {

    /**
     * @param sorted values in non-decreasing order
     * @return {left, right} with sorted[left] + sorted[right] == target, or an empty array
     */
    public static int[] findPair(int[] sorted, int target) {
        int left = 0;
        int right = sorted.length - 1;

        while (left < right) {
            long sum = (long) sorted[left] + sorted[right];   // long: no overflow

            if (sum == target) {
                return new int[] {left, right};
            }
            if (sum < target) {
                left++;    // sorted[left] is too small even with the largest partner
            } else {
                right--;   // sorted[right] is too big even with the smallest partner
            }
        }
        return new int[0];
    }
}
```

### Python equivalent

```python
def find_pair(sorted_values, target):
    left, right = 0, len(sorted_values) - 1
    while left < right:
        total = sorted_values[left] + sorted_values[right]
        if total == target:
            return [left, right]
        if total < target:
            left += 1
        else:
            right -= 1
    return []
```

## Complexity

O(n) time and O(1) extra space on sorted input. Sorting unsorted input adds O(n log n) and may change indices.

## Edge cases and pitfalls

- Empty and single-element arrays: the loop never runs, so return "not found".
- Equal values at distinct positions are valid pairs. `left < right` guards against using one element twice.
- Unsorted input invalidates the elimination argument.

## Variant: in-place compaction

For a sorted array, `write` points at the next free output slot. The prefix before `write` holds exactly the distinct values processed so far.

```java
/** Two pointers in the same direction: compact a sorted array in place. */
public final class RemoveDuplicatesSorted {

    /**
     * Moves the distinct values to the front of the array, in order.
     *
     * @return the number of distinct values; positions after it are leftovers
     */
    public static int removeDuplicates(int[] sorted) {
        int write = 0;   // sorted[0..write) holds the distinct values found so far

        for (int read = 0; read < sorted.length; read++) {
            boolean isNewValue = write == 0 || sorted[read] != sorted[write - 1];
            if (isNewValue) {
                sorted[write] = sorted[read];
                write++;
            }
        }
        return write;
    }
}
```

### Python equivalent

```python
def remove_duplicates(sorted_values):
    write = 0
    for value in sorted_values:
        if write == 0 or value != sorted_values[write - 1]:
            sorted_values[write] = value
            write += 1
    return write
```

O(n) time and O(1) space. The returned length defines the meaningful prefix.

## LeetCode connections

These stages describe a learning progression, not LeetCode’s official difficulty.

### Fundamentals

- Valid Palindrome (125)
- Remove Duplicates from Sorted Array (26)

### Intermediate

- Two Sum II, Input Array Is Sorted (167)
- 3Sum (15)
- Container With Most Water (11)

### Advanced

- Trapping Rain Water (42)
