---
title: Recurrence Relations
description: "Turn a recursive algorithm into a recurrence, then solve it by unrolling, recursion trees and the substitution method. Merge sort, binary search and Strassen as worked cases, with an interactive tree explorer."
sidebar:
  order: 4
---

A recursive algorithm's running time is itself defined recursively: the cost of size `n` is the cost of the smaller calls plus the work done at this level. That equation is a **recurrence**. Solving it gives the closed-form growth, such as `Θ(n log n)`. This page covers writing the recurrence and three ways to solve it. The [Master Theorem](/notes/dsa/foundations/master-theorem/) is the shortcut for the most common shape.

:::note[Four solving methods in CLRS Chapter 4]
Substitution (guess, then prove by induction), recursion tree (add up the cost of each level), the master method (a formula for one common shape), and Akra–Bazzi (a calculus-based generalisation). This page does the first two. The recursion tree is the best way to guess, and substitution is the way to prove (CLRS p. 80).
:::

## Writing a recurrence

For a divide-and-conquer algorithm, count three costs (CLRS p. 41):

- **Divide:** the cost of splitting the problem.
- **Conquer:** the recursive calls, written as `a · T(n/b)` for `a` subproblems each `1/b` the size.
- **Combine:** the cost of merging the answers.

Merge sort splits in `Θ(1)`, recurses on two halves, and merges in `Θ(n)`:

$$T(n) = 2\,T(n/2) + \Theta(n)$$

Other recurrences you will meet:

| Algorithm | Recurrence | Why |
|-----------|-----------|-----|
| Binary search | `T(n) = T(n/2) + Θ(1)` | one half, constant work to compare |
| Merge sort | `T(n) = 2T(n/2) + Θ(n)` | two halves, linear merge |
| Factorial, linear scan | `T(n) = T(n-1) + Θ(1)` | one call on `n-1` |
| Naive Fibonacci | `T(n) = T(n-1) + T(n-2) + Θ(1)` | two overlapping calls |
| Strassen matrix multiply | `T(n) = 7T(n/2) + Θ(n²)` | seven half-size products, quadratic additions |

By convention the base case is `T(n) = Θ(1)` for small `n` and is usually left out, and floors and ceilings are ignored because they do not change the order of growth (CLRS p. 41, p. 102).

## Method 1: unrolling

Expand the recurrence a few times until a pattern appears. For `T(n) = T(n-1) + 1` with `T(0) = 1`:

$$T(n) = T(n-1) + 1 = T(n-2) + 2 = \dots = T(0) + n = n + 1$$

This works cleanly for the linear "one smaller call" shapes. For halving shapes it turns into a recursion tree.

## Method 2: the recursion tree

Draw the calls as a tree. Each node is labelled with the work done in that call alone (not including its children). Add up each level, then add the levels. CLRS's first example is merge sort (p. 42):

- Level `i` has `2ⁱ` nodes, each of size `n/2ⁱ` and cost `c·n/2ⁱ`, so the **level total is `c·n`**, the same on every level. Doubling the nodes and halving the cost cancel.
- The tree has `lg n + 1` levels (levels `0` to `lg n`).
- Total: `c·n · lg n` plus the leaves, so `Θ(n log n)`.

Try it. The explorer below takes `a`, `b` and `d` for `T(n) = a·T(n/b) + nᵈ`, draws the cost per level as bars, and says which level dominates. Start with "Merge sort" (every bar equal), then "4T(n/2) + n" (bars grow, leaves dominate) and "T(n/2) + n" (bars shrink, root dominates).

<iframe class="viz" src="/notes/viz/master-theorem/explorer.html" title="Recursion tree explorer" loading="lazy" style="height:620px"></iframe>

### A second example where the cost shrinks

CLRS also analyses `T(n) = 3T(n/4) + cn²` (pp. 95 to 97). At depth `i` there are `3ⁱ` nodes, each costing `c(n/4ⁱ)²`, so level `i` costs

$$3^i \cdot c\left(\frac{n}{4^i}\right)^2 = \left(\frac{3}{16}\right)^i c\,n^2$$

The ratio `3/16` is below 1, so the levels shrink geometrically and the sum is dominated by the root. Summing the infinite series gives at most `(16/13) c n²`, and the leaves add `Θ(n^{log₄ 3})`, which is smaller than `n²`. So `T(n) = O(n²)`, and since the root alone costs `cn²`, it is `Θ(n²)`. In the explorer this is the "3T(n/4) + n²" preset.

The shape of the cost-per-level column tells you the answer:

| Cost per level | Dominated by | Result |
|----------------|--------------|--------|
| Grows geometrically toward the leaves | the leaves | `Θ(number of leaves)` |
| Roughly constant | every level equally | `Θ(level cost × number of levels)` |
| Shrinks geometrically toward the leaves | the root | `Θ(root cost)` |

Those three rows are exactly the three cases of the master theorem.

## Method 3: the substitution method

A recursion tree gives a **guess**. Substitution **proves** it with induction. Two steps (CLRS p. 90): guess the form of the solution with symbolic constants, then use induction to show it works and find the constants.

Prove `T(n) = 2T(⌊n/2⌋) + Θ(n)` is `O(n log n)` (CLRS pp. 90 to 91). Assume the hypothesis `T(m) ≤ c·m·lg m` for all `m < n`. Then:

$$
\begin{aligned}
T(n) &\le 2\,c\lfloor n/2\rfloor \lg\lfloor n/2\rfloor + \Theta(n) \\
     &\le c\,n \lg (n/2) + \Theta(n) \\
     &= c\,n \lg n - c\,n + \Theta(n) \\
     &\le c\,n \lg n
\end{aligned}
$$

The last step holds once `c` is large enough that `c·n` swallows the `Θ(n)` term. Then check the base cases: with `n₀ = 2`, picking `c = max{T(2), T(3)}` covers them.

### Pitfalls of the substitution method

- **Use the exact hypothesis, not a big-O.** Assuming "`T(n) = O(n log n)`" in the induction is dangerous because the hidden constant can drift. Use `T(n) ≤ c·n lg n` with a fixed `c` (p. 91).
- **When the proof almost works, strengthen the hypothesis.** For `T(n) = 2T(n/2) + Θ(1)` the guess `T(n) ≤ cn` fails by an additive constant. The fix is to guess a *lower-order-subtracted* form, `T(n) ≤ cn − d`, which gives a stronger statement that the induction can carry (p. 92).
- **There is no general rule for guessing.** Use the recursion tree, similarity to known recurrences, or loose upper and lower bounds that you tighten (p. 92).
- **Do not prove only one side.** Prove `O` and `Ω` separately and combine them into `Θ`.

## Checking a closed form in code

You can sanity-check a solved recurrence numerically. Merge sort's recurrence with `T(1) = 1` has the exact solution `T(n) = n·lg n + n` for powers of two, and the linear recurrence gives `n + 1`:

```java
/** T(n) = 2T(n/2) + n with T(1) = 1, for n a power of two. */
static long t(long n) {
    if (n == 1) return 1;
    return 2 * t(n / 2) + n;
}

/** T(n) = T(n-1) + 1 with T(0) = 1. */
static long linear(int n) { return n == 0 ? 1 : linear(n - 1) + 1; }
```

Compiled and checked: `t(2^k) == n·k + n` for `k = 0..10` (for example `t(16) = 80`, matching the explorer's exact total) and `linear(n) == n + 1` for `n = 0..50`.

## Edge cases and pitfalls

- **Not every recurrence is a master recurrence.** `T(n) = T(n-1) + T(n-2) + 1` does not divide by a constant factor. Solve it with a tree or substitution. It grows like `1.618ⁿ`.
- **Uneven splits.** `T(n) = T(n/3) + T(2n/3) + n` is `Θ(n log n)` but the tree is lopsided. Each level still costs at most `n`, and the longest path has about `log_{3/2} n` levels.
- **Forgetting the leaves.** The leaf level can dominate (case 1). Count the leaves explicitly.
- **Mistaking the number of levels.** Halving gives `log₂ n`, thirds give `log₃ n`. Constant-base logarithms differ only by a constant, so asymptotically they agree.
- **Confusing work per call with total work.** Label each node with its own work only.

## Interview use

When you present a divide-and-conquer solution, write the recurrence on the whiteboard, then say which of the three tree shapes it is. "Two half-size calls plus a linear merge, so every level costs `n` and there are `log n` levels: `n log n`." For quicksort, note the recurrence depends on the split: balanced is `n log n`, always-one-sided is `n²`.

## Key takeaways

- A recurrence is the running time written recursively. Divide, conquer, combine are the three costs.
- A recursion tree turns it into a sum by levels. Look at how the cost per level changes toward the leaves.
- Substitution proves a guess by induction. Use an explicit constant and strengthen the hypothesis if the proof is slightly off.
- Growing, flat and shrinking level costs correspond to the three master-theorem cases.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Section 2.3.2 (merge sort recurrence and tree), pp. 41 to 43; Chapter 4 overview of solving methods, p. 80; substitution method, Section 4.3, pp. 90 to 94; recursion-tree method, Section 4.4, pp. 94 to 101.
