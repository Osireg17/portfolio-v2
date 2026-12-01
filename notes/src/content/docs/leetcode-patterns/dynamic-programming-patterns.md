---
title: Dynamic Programming Patterns
description: Repeated subproblems, counting and optimal values, shown with the house robber recurrence, with an interactive trace and Java and Python.
sidebar:
  order: 17
---

Solve a problem by defining a state, writing how a state depends on smaller states, and computing each state once. Brute-force recursion repeats subproblems, and DP removes the repetition.

## Revision

| Recall | Check |
|--------|-------|
| Recognise | Overlapping subproblems with a count, optimum, or feasibility result |
| Avoid when | Subproblems do not repeat, or a provably safe local choice gives a simpler greedy scan. |
| Template | State → base cases → transitions → order → answer. |
| Cost | States × transition work / stored states |
| Pitfall | A recurrence without a precise state definition is easy to mis-index. |

## Learning

:::note[Correctness invariant]
For house robber, before processing a house, `prev` is the optimum through the preceding house and `prev2` is the optimum through the one before that. Choose between skipping the house and taking it.
:::

## When to recognise it

- The problem has repeated subproblems and an optimal value or a count.
- The state is a position in a sequence or grid, plus a little extra information.
- Several choices can lead to the same smaller state; compare them instead of assuming a local choice is safe.

### Why the algorithm follows

Name the state and what it means, write base cases, list the choices that lead into it, and form a recurrence. Compute in dependency order and compress space only after the dependencies are clear.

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

### Python equivalent

```python
def rob(values):
    prev2 = prev = 0
    for value in values:
        next_value = max(prev, prev2 + value)
        prev2, prev = prev, next_value
    return prev
```

## Complexity

O(n) time and O(1) extra space. This version allows choosing no houses. In general, DP cost is the number of states times the work per transition.

## Edge cases and pitfalls

- Empty input, a single element, and all zeros.
- Distinguish 0/1 knapsack, which loops capacities in descending order, from unbounded knapsack, which loops them ascending.

## Derive a DP during an interview

1. State the smaller question exactly: `D(i)` is the best result using the first `i` houses, including the option to take none.
2. List the last decision: skip house `i-1` for `D(i-1)`, or take it after `D(i-2)`.
3. Set bases for empty and one-house prefixes, then write the recurrence below.
4. Compute from small prefixes to large ones. Only then notice that each step needs two prior values and compress the table.

For **coin change**, use a different state: `C(a)` is the minimum coins to make amount `a`, or infinity if impossible. Set `C(0)=0` and `C(a)=1+min(C(a-c))` over usable coins. Unlike house robber, each state checks every coin; with amount `A` and `m` coin types, time is O(A·m), space O(A). For combinations or counting, change the state meaning and transition; do not reuse a minimum-coin recurrence by changing only the return value.

Common state shapes are a sequence prefix, a grid cell, `(index, remaining capacity)`, or two sequence indices. The state must contain every fact that affects future choices, but no history that the transition no longer needs. Memoisation and tabulation compute the same recurrence; tabulation needs a dependency order.

### Java implementation: coin change

```java
public static int coinChange(int[] coins, int amount) {
    if (amount < 0) throw new IllegalArgumentException();
    for (int coin : coins) if (coin <= 0) throw new IllegalArgumentException();
    int[] dp = new int[amount + 1];
    java.util.Arrays.fill(dp, amount + 1); // unreachable sentinel
    dp[0] = 0;
    for (int a = 1; a <= amount; a++) {
        for (int coin : coins) {
            if (coin <= a) dp[a] = Math.min(dp[a], dp[a - coin] + 1);
        }
    }
    return dp[amount] > amount ? -1 : dp[amount];
}
```

### Python equivalent

```python
def coin_change(coins, amount):
    if amount < 0 or any(coin <= 0 for coin in coins):
        raise ValueError('amount must be non-negative and coins positive')
    dp = [0] + [amount + 1] * amount
    for a in range(1, amount + 1):
        for coin in coins:
            if coin <= a:
                dp[a] = min(dp[a], dp[a - coin] + 1)
    return -1 if dp[amount] > amount else dp[amount]
```

The sentinel `amount + 1` is safe for positive denominations: even using all 1-value coins requires at most `amount` coins. When no 1-value coin exists, impossible states remain above `amount`. An empty coin list returns 0 only for amount 0.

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

## Compare: DP vs Greedy

Use [greedy](/notes/leetcode-patterns/greedy-patterns/) when a local decision has a proof that it cannot harm the global result. Use DP when future choices depend on earlier choices and a compact state can represent the alternatives. House Robber must compare take versus skip; choosing the largest available house locally can fail.

## LeetCode connections

These stages describe a learning progression, not LeetCode’s official difficulty.

### Fundamentals

- Climbing Stairs (70)
- Unique Paths (62)

### Intermediate

- House Robber (198)
- Coin Change (322)
- Partition Equal Subset Sum (416)

### Advanced

- Longest Common Subsequence (1143)
