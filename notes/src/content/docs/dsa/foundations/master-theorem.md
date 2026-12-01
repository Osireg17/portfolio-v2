---
title: The Master Theorem
description: "Solve T(n) = aT(n/b) + f(n) by comparing f(n) with the watershed function n^(log_b a). The three cases, worked examples for merge sort, binary search and Strassen, and when it does not apply."
sidebar:
  order: 5
---

Most divide-and-conquer algorithms have a running time of the form `T(n) = a·T(n/b) + f(n)`. The master theorem reads the answer straight off `a`, `b` and `f(n)` once you compare `f(n)` against one function: `n^(log_b a)`. It is the easiest of the four methods when it applies (CLRS p. 80).

:::note[The shape it solves]
$$T(n) = a\,T(n/b) + f(n), \qquad a > 0,\; b > 1$$
A problem of size `n` is split into `a` subproblems, each of size `n/b`. The **driving function** `f(n)` is the cost of dividing and combining. Floors and ceilings do not matter, so write `n/b` and ignore rounding (CLRS p. 102).
:::

## The watershed function

Compare `f(n)` with the **watershed function**

$$n^{\log_b a}$$

This is the number of leaves in the recursion tree: the tree has `log_b n` levels with `aⁱ` nodes at level `i`, so the bottom level has `a^{log_b n} = n^{log_b a}` nodes. Which side wins decides who dominates the total cost.

## The three cases

CLRS Theorem 4.1 (pp. 102 to 103):

| Case | Condition | Result | Dominated by |
|------|-----------|--------|--------------|
| 1 | `f(n) = O(n^{log_b a − ε})` for some `ε > 0` | `T(n) = Θ(n^{log_b a})` | the **leaves**: cost per level grows towards the leaves |
| 2 | `f(n) = Θ(n^{log_b a} · lgᵏ n)` for some `k ≥ 0` | `T(n) = Θ(n^{log_b a} · lg^{k+1} n)` | **every level** about equally: `log n` levels of equal cost |
| 3 | `f(n) = Ω(n^{log_b a + ε})` for some `ε > 0`, **and** `a·f(n/b) ≤ c·f(n)` for some `c < 1` | `T(n) = Θ(f(n))` | the **root**: cost per level shrinks towards the leaves |

In words: `f` polynomially smaller than the watershed means case 1, the same up to a log factor means case 2, polynomially larger means case 3. The most common version of case 2 has `k = 0`: if `f(n) = Θ(n^{log_b a})` then `T(n) = Θ(n^{log_b a} · log n)`.

The explorer shows each case as a cost-per-level chart. Try the presets, then change `a`, `b` and `d` yourself.

<iframe class="viz" src="/notes/viz/master-theorem/explorer.html" title="Master theorem explorer" loading="lazy" style="height:620px"></iframe>

## Using it: a four-step recipe

1. Read off `a`, `b` and `f(n)`.
2. Compute the watershed `n^{log_b a}`.
3. Compare `f(n)` to it. They must be **polynomially** separated for cases 1 and 3.
4. State the case, check the regularity condition for case 3, write the answer.

### Worked examples (CLRS pp. 104 to 105)

| Recurrence | `a`, `b` | Watershed | Compare | Case | Solution |
|------------|----------|-----------|---------|------|----------|
| `9T(n/3) + n` | 9, 3 | `n^{log₃ 9} = n²` | `n = O(n^{2−ε})` | 1 | `Θ(n²)` |
| `T(2n/3) + 1` | 1, 3/2 | `n⁰ = 1` | `1 = Θ(1)` | 2, `k = 0` | `Θ(log n)` |
| `3T(n/4) + n lg n` | 3, 4 | `n^{log₄ 3} ≈ n^0.79` | `n lg n = Ω(n^{0.79+ε})`; regularity: `3(n/4)lg(n/4) ≤ (3/4) n lg n` | 3, `c = 3/4` | `Θ(n lg n)` |
| `2T(n/2) + n lg n` | 2, 2 | `n` | `n lg n = Θ(n · lg¹ n)` | 2, `k = 1` | `Θ(n lg² n)` |
| `2T(n/2) + Θ(n)` (merge sort) | 2, 2 | `n` | `Θ(n)` | 2, `k = 0` | `Θ(n lg n)` |

The `T(2n/3) + 1` row is a good one to remember: `a = 1`, so the watershed is constant and a constant `f` matches it.

### Algorithms you already know

| Algorithm | Recurrence | Case | Result |
|-----------|-----------|------|--------|
| Binary search | `T(n) = T(n/2) + Θ(1)` | 2 (watershed `n⁰`, `f = Θ(1)`) | `Θ(log n)` |
| Merge sort | `T(n) = 2T(n/2) + Θ(n)` | 2 | `Θ(n log n)` |
| Strassen | `T(n) = 7T(n/2) + Θ(n²)` | 1 (watershed `n^{lg 7} ≈ n^2.81`) | `Θ(n^{lg 7})` |
| Naive recursive matrix multiply | `T(n) = 8T(n/2) + Θ(1)` | 1 (watershed `n³`) | `Θ(n³)` |
| Binary tree traversal, balanced | `T(n) = 2T(n/2) + Θ(1)` | 1 (watershed `n`) | `Θ(n)` |

Strassen's `7` multiplications instead of `8` is what moves the watershed from `n³` to `n^{2.81}` (CLRS p. 89).

## When the master theorem does not apply

- **`f(n)` falls in a gap.** `T(n) = 2T(n/2) + n/lg n` has a driving function that is smaller than the watershed `n`, but only by a log factor, not a polynomial one. It is not case 1 (no `n^ε` gap) and not case 2 (`k` would be negative). Use a recursion tree.
- **Case 3 without regularity.** The extra condition `a·f(n/b) ≤ c·f(n)` can fail for oddly behaved `f`, and then the theorem does not apply. Most polynomially bounded functions you will meet satisfy it, so it is usually a quick check (CLRS pp. 103 to 104).
- **The subproblems are not equal fractions.** `T(n) = T(n/3) + T(2n/3) + n`, or `T(n) = T(n−1) + n`, are not master recurrences. Use a recursion tree and substitution. The subtract-by-one shape sums to `Θ(n²)`.
- **`a` or `b` is not constant**, or `a < 1`.
- **The recurrence is not "divide into equal parts".** Fibonacci's `T(n−1) + T(n−2)` needs other tools.

For those, fall back on the [recursion tree and substitution methods](/notes/dsa/foundations/recurrence-relations/). The Akra–Bazzi method (CLRS Section 4.7) generalises the master theorem using calculus.

## Edge cases and common mistakes

- **Comparing without a polynomial gap.** `n` versus `n lg n` are not polynomially separated. That is case 2 territory with `k`, not case 1 or 3.
- **Using `log n` where the base matters.** In the watershed, the base of the log is `b`, not 2. `n^{log₃ 9} = n²`, not `n^{log₂ 9}`.
- **Forgetting that `a` multiplies the watershed's exponent.** `log_b a` is a ratio of logs, not `a/b`.
- **Applying case 3 and skipping regularity.** State the check, even briefly.
- **Treating `f(n)` as the whole cost.** `f` is only the divide-plus-combine cost at one level.

## Interview use

You rarely need the full statement, but you should be able to do this on the spot: "two half-size recursive calls and a linear merge, so `n` is the watershed and `f = n` matches it, `n log n`". Two recurrences to have memorised: `T(n) = T(n/2) + 1 → log n` and `T(n) = 2T(n/2) + n → n log n`. For quicksort, the master theorem only covers the balanced split. The worst case `T(n) = T(n−1) + n` is `Θ(n²)` and needs unrolling.

## Key takeaways

- Solve `T(n) = aT(n/b) + f(n)` by comparing `f(n)` with the watershed `n^{log_b a}`.
- `f` smaller: leaves dominate, `Θ(n^{log_b a})`. Equal: `Θ(n^{log_b a} log n)`. Larger (with regularity): root dominates, `Θ(f(n))`.
- The gap must be **polynomial** for cases 1 and 3.
- The cost-per-level picture explains the three cases, so you can rederive them from a recursion tree.
- If it does not fit the form, use a recursion tree to guess and substitution to prove.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Section 4.5, "The master method for solving recurrences", pp. 101 to 105: the theorem is on pp. 102 to 103 and the worked examples on pp. 104 to 105. Strassen's seven multiplications, p. 89. Overview of the four methods, p. 80.
