---
title: "Greedy or Dynamic Programming?"
description: "How to decide between a greedy rule and DP: the exchange argument, the classic counter-examples, and a checklist for unfamiliar optimisation problems."
sidebar:
  order: 28
---

Both greedy and dynamic programming solve optimisation problems by building on smaller pieces. Greedy commits to one choice per step and never looks back. DP keeps the best answer for every smaller state, so it can compare choices before committing. Greedy is faster and shorter when it is correct. DP is the safe answer when you cannot prove greedy is correct.

## The core difference

| | Greedy | Dynamic programming |
|---|---|---|
| Decision | One locally best choice, final | All choices tried, best kept |
| Needs | A proof that local best is globally best | Overlapping subproblems and optimal substructure |
| Typical cost | `O(n)` or `O(n log n)` after a sort | Number of states times work per state |
| If the rule is wrong | Silently returns a wrong answer | Still correct |
| Code | Short | A table and a recurrence |

A greedy algorithm is a DP in which, at each state, you can prove which transition wins without evaluating the others.

## Check the greedy-choice property

Greedy is correct when two things hold:

- **Greedy-choice property.** Some optimal solution contains the greedy first choice.
- **Optimal substructure.** After making that choice, what remains is a smaller instance of the same problem.

The standard proof is an **exchange argument**: take any optimal solution that does not use the greedy choice, swap it in, and show the result is no worse.

*Activity selection (pick the most non-overlapping intervals).* Sort by end time and always take the interval that ends earliest. Suppose an optimal solution starts with some other interval. It ends no earlier than the greedy one, so replacing it with the greedy interval cannot cause an overlap and keeps the count the same. Repeat for the remaining intervals.

If you cannot write an argument like this in a few sentences, treat the greedy rule as unproven.

## Counter-examples that break greedy

| Problem | Greedy rule | Why it fails | Use |
|---------|-------------|--------------|-----|
| Coin change, coins `{1, 3, 4}`, amount 6 | Largest coin first | Gives `4 + 1 + 1` (3 coins), but `3 + 3` uses 2 | DP |
| Coin change, coins `{1, 5, 10, 25}` | Largest coin first | Works, because these coin values divide neatly | Greedy is fine, but the DP is also correct |
| 0/1 knapsack, items (value, weight) `(60,10) (100,20) (120,30)`, capacity 50 | Best value per weight | Takes the first two for 160, but the last two give 220 | DP |
| Fractional knapsack, same items | Best value per weight | Items can be split, so there is never wasted capacity | Greedy |
| Activity selection | Earliest start | Picks `(0,10)` and blocks two short intervals | Greedy by earliest **end** |
| Longest path or fewest-steps problems with state | Nearest next step | A locally cheap step can force an expensive later one | DP or shortest paths |

The coin example is the one to remember. Greedy for coins depends on the specific denominations (a property of the coin system), not on the problem shape, so an arbitrary coin set needs DP. You can check that with the greedy version:

```java
static int greedyCoins(int[] coinsDesc, int amount) {   // coins sorted largest first
    int n = 0;
    for (int c : coinsDesc) { n += amount / c; amount %= c; }
    return amount == 0 ? n : -1;
}
```

```python
def greedy_coins(coins, amount):
    n = 0
    for c in sorted(coins, reverse=True):
        n += amount // c
        amount %= c
    return n if amount == 0 else -1
```

On `{1, 3, 4}` and amount 6 this returns 3, while the [DP from the DP page](/notes/leetcode-patterns/dynamic-programming-patterns/) returns 2.

## Decision checklist

1. **Can I describe the choice at each step in one sentence?** If so, try to prove it with an exchange argument.
2. **Does the problem say "maximum number of" non-overlapping things, or "minimum number of" resources over a sorted order?** Those are usually greedy after a sort (intervals, meeting rooms, jump game, gas station).
3. **Do items have weights or capacities that can be split or not?** Splittable items: greedy by ratio. Indivisible items: DP.
4. **Does a choice change what is allowed later in a way that is not monotone?** (Cooldowns, parity, exact totals, count of items.) Use DP and put that information in the state.
5. **Are you counting ways, or asking for an exact sum or length?** Counting and exact-target problems are almost always DP, not greedy.
6. **Is the answer small enough to brute-force and compare?** For an unproven greedy, test it against a brute force on random small inputs before trusting it.

## Problem types, side by side

| Signal in the statement | Likely tool | Example |
|--------------------------|-------------|---------|
| Most non-overlapping intervals; fewest to remove | Greedy by end time | Non-overlapping Intervals (435) |
| Can you reach the end; fewest jumps | Greedy with a reach variable | Jump Game (55), Jump Game II (45) |
| Minimum arrows, fewest platforms | Greedy after sorting | Minimum Number of Arrows to Burst Balloons (452) |
| Number of ways to reach a total | DP | Coin Change II (518) |
| Fewest coins for arbitrary coins | DP | Coin Change (322) |
| Best subset under a capacity | DP (0/1 knapsack) | Partition Equal Subset Sum (416) |
| Best split of a sequence into parts | DP over the split point | Word Break (139) |
| Largest subarray sum | Either: Kadane's is DP with one variable | Maximum Subarray (53) |

Maximum Subarray shows that the two ideas overlap. Kadane's algorithm is `dp[i] = max(a[i], dp[i-1] + a[i])` reduced to a single running variable, and people often call it greedy.

## When both work

Some problems accept both, such as Jump Game (greedy reach or a boolean DP). Choose greedy for speed and simplicity if you can justify it, and keep the DP in mind as a fallback and as a checker. In an interview, say which you are using and why it is correct, because "it passes the examples" is not a justification.

## Key takeaways

- Greedy needs a proof (an exchange argument), and DP does not, so DP is the default when you are unsure.
- If a locally best choice can hurt a later step, or the target is an exact sum or count of ways, use DP.
- Fractional or sortable-by-one-key problems (intervals by end time, splittable ratios) are the usual greedy wins.
- Test an unproven greedy against a brute force on random small inputs before relying on it.
