---
title: Greedy Patterns
description: Safe local choices for reachability, intervals and scheduling, shown with Jump Game, with an interactive trace and Java.
sidebar:
  order: 25
---

Make the locally best choice at each step and never reconsider it. It only works when you can argue that no better global answer is lost by that choice.

:::note[Correctness invariant]
For Jump Game, `reach` is the farthest index reachable using the processed reachable positions. If `i` exceeds `reach`, no earlier index can cross the gap.
:::

## When to recognise it

- Reachability and "can I get there?" questions.
- Scheduling and interval selection where sorting by one key exposes a safe choice.
- Problems where you can justify the choice with an exchange argument.

## Worked example

`[2, 3, 1, 1, 4]`. From index 0, reach becomes 2. At index 1, reach becomes 4, which is the last index, so the answer is true.

## Interactive visualisation

Watch reach grow as the scan moves right. At each index the farthest reachable position is updated, and the scan stops as soon as it reaches the end or lands on an index it cannot reach. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/greedy-patterns/walkthrough.html" title="greedy patterns walkthrough" loading="lazy" allowfullscreen style="height:780px"></iframe>

## Java implementation

```java
public static boolean canJump(int[] a) {
    if (a.length == 0) return false;
    long reach = 0;
    for (int i = 0; i < a.length && i <= reach; i++) {
        reach = Math.max(reach, (long) i + a[i]);
        if (reach >= a.length - 1) return true;
    }
    return false;
}
```

## Complexity

O(n) time and O(1) space. Assumes non-negative jump lengths, and that any jump up to that length is allowed.

## Edge cases and pitfalls

- Empty input, a single element, and zeros that block progress.
- A local choice needs a proof, not just intuition. Many problems that look greedy need DP.

## LeetCode connections

- Jump Game (55)
- Gas Station (134)
- Non-overlapping Intervals (435)
- Task Scheduler (621)
