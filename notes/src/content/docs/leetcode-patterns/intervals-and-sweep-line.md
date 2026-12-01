---
title: Intervals and Sweep Line
description: Merging overlapping intervals and counting concurrency with a sweep line, with an interactive trace and Java and Python.
sidebar:
  order: 6
---

Sort intervals by start and scan once, or turn each interval into start and end events and sweep across them. Either way the sort is the main cost.

## Revision

| Recall | Check |
|--------|-------|
| Recognise | Overlaps, merged ranges, or event concurrency |
| Avoid when | The task is about arbitrary graph connectivity rather than ordered endpoints. |
| Template | Sort, then scan; decide closed versus half-open endpoints first. |
| Cost | O(n log n) / O(n) |
| Pitfall | Touching endpoints behave differently under different interval conventions. |

## Learning

:::note[Correctness invariant]
After processing the sorted starts, the output is a set of disjoint merged intervals covering exactly the processed input. Merge into the last interval when the next start is no later than its end.
:::

## When to recognise it

- Overlaps, merging, inserting, or removing the fewest intervals.
- Event ordering and scheduling: how many meetings overlap at once?
- Anything with a start and an end on a number line.

### Why the algorithm follows

Sort starts to make every future interval appear to the right. Merge with the last output interval while they overlap; otherwise start a new one. For concurrency, turn boundaries into events and define tie order.

## Worked example

`[1,3]`, `[2,5]`, `[7,8]` becomes `[1,5]`, `[7,8]`. The second interval starts at 2, before the first ends at 3, so they merge to `[1,5]`. The third starts after 5, so it stays separate.

## Interactive visualisation

Watch overlapping intervals merge on a number line, and a sweep line count how many are open at once. In merge mode the intervals are sorted by start first. In sweep mode each interval becomes a +1 event at its start and a -1 event at its end. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/intervals-and-sweep-line/walkthrough.html" title="intervals and sweep line walkthrough" loading="lazy" allowfullscreen style="height:940px"></iframe>

## Java implementation

```java
public static int[][] merge(int[][] intervals) {
    int[][] a = java.util.Arrays.stream(intervals).map(int[]::clone).toArray(int[][]::new);
    java.util.Arrays.sort(a, java.util.Comparator.comparingInt(x -> x[0]));
    java.util.List<int[]> out = new java.util.ArrayList<>();
    for (int[] x : a) {
        if (out.isEmpty() || x[0] > out.get(out.size() - 1)[1]) {
            out.add(x);
        } else {
            int[] last = out.get(out.size() - 1);
            last[1] = Math.max(last[1], x[1]);
        }
    }
    return out.toArray(new int[0][]);
}
```

### Python equivalent

```python
def merge(intervals):
    result = []
    for left, right in sorted(intervals):
        if not result or left > result[-1][1]:
            result.append([left, right])
        else:
            result[-1][1] = max(result[-1][1], right)
    return result
```

## Complexity

O(n log n) time and O(n) extra space, including the copied intervals. Assumes valid closed intervals.

## Edge cases and pitfalls

- Empty input, nested intervals, and touching endpoints (`[1,2]` and `[2,3]` merge for closed intervals).
- Half-open intervals may need a different policy at the boundary.

## Variant: sweep line for maximum concurrent intervals

For positive-length half-open intervals `[start, end)`, process an end before a start at equal coordinates.

```java
public static int maxConcurrent(int[][] intervals) {
    java.util.TreeMap<Integer, Integer> events = new java.util.TreeMap<>();
    for (int[] x : intervals) {
        if (x[0] >= x[1]) throw new IllegalArgumentException();
        events.merge(x[0], 1, Integer::sum);
        events.merge(x[1], -1, Integer::sum);
    }
    int active = 0, best = 0;
    for (int delta : events.values()) {
        active += delta;
        best = Math.max(best, active);
    }
    return best;
}
```

### Python equivalent

```python
from collections import defaultdict

def max_concurrent(intervals):
    events = defaultdict(int)
    for start, end in intervals:
        if start >= end:
            raise ValueError('invalid half-open interval')
        events[start] += 1
        events[end] -= 1
    active = best = 0
    for point in sorted(events):
        active += events[point]
        best = max(best, active)
    return best
```

O(n log n) time and O(n) space. Summing the deltas at equal coordinates gives the number active immediately after that coordinate. Closed endpoints need a different tie policy.

## LeetCode connections

These stages describe a learning progression, not LeetCode’s official difficulty.

### Fundamentals

- Summary Ranges (228)
- Merge Intervals (56)

### Intermediate

- Insert Interval (57)
- Non-overlapping Intervals (435)

### Advanced

- Meeting Rooms II (253)
