---
title: Intervals and Sweep Line
description: Merging overlapping intervals and counting concurrency with a sweep line, with an interactive trace and Java.
sidebar:
  order: 6
---

Sort intervals by start and scan once, or turn each interval into start and end events and sweep across them. Either way the sort is the main cost.

:::note[Correctness invariant]
After processing the sorted starts, the output is a set of disjoint merged intervals covering exactly the processed input. Merge into the last interval when the next start is no later than its end.
:::

## When to recognise it

- Overlaps, merging, inserting, or removing the fewest intervals.
- Event ordering and scheduling: how many meetings overlap at once?
- Anything with a start and an end on a number line.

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

O(n log n) time and O(n) space. Summing the deltas at equal coordinates gives the number active immediately after that coordinate. Closed endpoints need a different tie policy.

## LeetCode connections

- Merge Intervals (56)
- Insert Interval (57)
- Meeting Rooms II (253)
- Non-overlapping Intervals (435)
