---
title: Dynamic Programming Patterns
description: Repeated subproblems, counting and optimal values, shown with the house robber recurrence, with an interactive trace and Java.
sidebar:
  order: 17
---

Solve a problem by defining a state, writing how a state depends on smaller states, and computing each state once. Brute-force recursion repeats subproblems, and DP removes the repetition.

:::note[Correctness invariant]
For house robber, before processing a house, `prev` is the optimum through the preceding house and `prev2` is the optimum through the one before that. Choose between skipping the house and taking it.
:::

## When to recognise it

- The problem has repeated subproblems and an optimal value or a count.
- The state is a position in a sequence or grid, plus a little extra information.
- A greedy choice fails, but "best of two options" works at each step.

## Worked example

`[2, 7, 9, 3, 1]`. The best total using the first i houses is `2, 7, 11, 11, 12`, so the answer is 12 (houses 2, 9 and 1).

## Interactive visualisation

Watch the table fill in. House robber chooses between skipping a house and taking it, and coin change tries each coin for each amount. Both reuse answers to smaller subproblems instead of recomputing them. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/dynamic-programming-patterns/walkthrough.html" title="dynamic programming patterns walkthrough" loading="lazy" allowfullscreen style="height:760px"></iframe>

## Java implementation

```java
public static long rob(int[] a) {
    long prev2 = 0, prev = 0;
    for (int x : a) {
        long next = Math.max(prev, prev2 + x);   // skip, or take
        prev2 = prev;
        prev = next;
    }
    return prev;
}
```

## Complexity

O(n) time and O(1) extra space. This version allows choosing no houses. In general, DP cost is the number of states times the work per transition.

## Edge cases and pitfalls

- Empty input, a single element, and all zeros.
- Distinguish 0/1 knapsack, which loops capacities in descending order, from unbounded knapsack, which loops them ascending.

## Formal recurrence

Let `D(i)` be the maximum non-adjacent sum using the first `i` values.

$$
D(0)=0,\quad D(1)=\max(0,a_0)
$$

$$
D(i)=\max(D(i-1),D(i-2)+a_{i-1}),\quad i\geq 2
$$

| State | 0 | 1 | 2 | 3 | 4 | 5 |
|-------|---|---|---|---|---|---|
| Best | 0 | 2 | 7 | 11 | 11 | 12 |

Only two previous states are needed for the value, so auxiliary space is constant. Reconstructing the chosen houses needs extra information or recomputation.

## LeetCode connections

- House Robber (198)
- Coin Change (322)
- Longest Common Subsequence (1143)
- Unique Paths (62)
- Partition Equal Subset Sum (416)
