---
title: Greedy Patterns
description: Safe local choices for reachability, intervals and scheduling, shown with Jump Game, with an interactive trace and Java and Python.
sidebar:
  order: 18
---

Make the locally best choice at each step and never reconsider it. It only works when you can argue that no better global answer is lost by that choice.

## Revision

| Recall | Check |
|--------|-------|
| Recognise | A local choice can be proved safe for the global goal |
| Avoid when | A local choice changes future options and no exchange or invariant justifies it; use DP. |
| Template | Make a choice only with an exchange proof or invariant. |
| Cost | O(n) / O(1) for Jump Game |
| Pitfall | A plausible local optimum is not a proof. |

## Learning

:::note[Correctness invariant]
For Jump Game, `reach` is the farthest index reachable using the processed reachable positions. If `i` exceeds `reach`, no earlier index can cross the gap.
:::

## When to recognise it

- Reachability and "can I get there?" questions.
- Scheduling and interval selection where sorting by one key exposes a safe choice.
- Problems where you can justify the choice with an exchange argument.

### Why the algorithm follows

State the choice and show why replacing another candidate with it cannot worsen a solution. In Jump Game, track the farthest reachable index after each reachable position.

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

### Python equivalent

```python
def can_jump(values):
    if not values:
        return False
    reach = 0
    for i, jump in enumerate(values):
        if i > reach:
            break
        reach = max(reach, i + jump)
        if reach >= len(values) - 1:
            return True
    return False
```

## Complexity

O(n) time and O(1) space. Assumes non-negative jump lengths, and that any jump up to that length is allowed.

## Edge cases and pitfalls

- Empty input, a single element, and zeros that block progress.
- A local choice needs a proof, not just intuition. Many problems that look greedy need DP.

## Compare: Greedy vs Dynamic Programming

| Check | Greedy | [Dynamic programming](/notes/leetcode-patterns/dynamic-programming-patterns/) |
|-------|--------|---------------------|
| Decision | Commit to one local choice. | Compare choices for each defined state. |
| Proof | Exchange argument or invariant shows no optimum is lost. | Recurrence covers every valid predecessor or choice. |
| Warning | A tempting local choice can block a better future. | A state that omits relevant history gives a wrong recurrence. |

Try a small counterexample before committing to greedy. Coin Change with denominations `[1, 5, 6]` and amount 10 defeats "take the largest coin first": `6+1+1+1+1` uses five coins; `5+5` uses two.

## LeetCode connections

These stages describe a learning progression, not LeetCode’s official difficulty.

### Fundamentals

- Jump Game (55)

### Intermediate

- Gas Station (134)
- Non-overlapping Intervals (435)
- Task Scheduler (621)

### Advanced

- Jump Game II (45)
