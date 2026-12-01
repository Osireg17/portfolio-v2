---
title: Algorithm Analysis and Asymptotic Notation
description: "Count operations instead of seconds, then describe the growth with O, Ω and Θ. Formal definitions, worked proofs, best and worst cases, with an interactive operation counter and Java."
sidebar:
  order: 1
---

An algorithm's speed is how its work grows as the input grows, not how many seconds it takes on one machine. This page builds the vocabulary for that: operation counts, input size, best and worst case, and the notations O, Ω and Θ. Every later page uses it.

:::note[The idea in one paragraph]
Pick an input size `n`. Count the basic operations the algorithm performs as a function `T(n)`. Throw away constant factors and lower-order terms, because for large `n` they are dominated by the leading term. What remains is the **order of growth**, written with asymptotic notation. Compare algorithms by order of growth, not by stopwatch.
:::

## Why seconds are the wrong measure

Run time in seconds depends on the machine, the language, the compiler and what else is running. It tells you nothing about what happens when the input is ten times bigger. Counting operations as a function of the input size removes all of that and keeps the one thing that carries over: how the cost scales.

Grokking Algorithms makes the same point with its phone-book example: an algorithm's speed is described by its growth, in Big O notation, and not by a time in seconds (pp. 10 to 19).

## Counting operations

Choose one operation that dominates the cost (a comparison, an array access, a pair check) and count how many times it runs. The loop structure usually gives the answer directly:

- A single loop over `n` items runs its body at most `n` times.
- A loop that halves the remaining range each pass runs about `log₂ n` times.
- A loop nested inside another loop over the same data runs about `n²` times, or `n(n−1)/2` when the inner loop starts after the outer index.

The walkthrough below runs exactly those three shapes on the same array. Switch modes, change `n`, and watch the counter. The "worst case" line is the formula for that shape, and you can check it against what the trace actually does.

<iframe class="viz" src="/notes/viz/algorithm-analysis-and-asymptotic-notation/walkthrough.html" title="Counting operations walkthrough" loading="lazy" allowfullscreen style="height:900px"></iframe>

```java
static int linearSearch(int[] a, int target) {
    for (int i = 0; i < a.length; i++) {
        if (a[i] == target) return i;
    }
    return -1;
}

static int binarySearch(int[] a, int target) {
    int lo = 0, hi = a.length - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] == target) return mid;
        if (a[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}

static boolean hasPairSum(int[] a, int target) {
    for (int i = 0; i < a.length; i++) {
        for (int j = i + 1; j < a.length; j++) {
            if (a[i] + a[j] == target) return true;
        }
    }
    return false;
}
```

`binarySearch` needs a sorted array. Compiled with `javac` and checked against the trace on 180 random cases for each language.

## Growth rates you will meet

| n | log₂ n | n log₂ n | n² | 2ⁿ |
|---|--------|----------|-----|----|
| 10 | 3.3 | 33 | 100 | 1,024 |
| 100 | 6.6 | 664 | 10,000 | about 1.3 × 10³⁰ |
| 1,000 | 10 | 9,966 | 1,000,000 | about 10³⁰¹ |
| 1,000,000 | 19.9 | about 2 × 10⁷ | 10¹² | beyond any machine |

Plot the same functions and the gap becomes obvious. Drag `n` to see each curve's value, switch to a log scale to fit them all on one chart, and click a legend entry to hide a curve.

<iframe class="viz" src="/notes/viz/algorithm-analysis-and-asymptotic-notation/growth-chart.html" title="Growth rates of common running times" loading="lazy" style="height:640px"></iframe>

The gap between rows is the point. At a million items `log n` is about 20, `n²` is a trillion, and an exponential algorithm is unusable by `n = 100`. That is why order of growth decides which algorithms are acceptable long before constants do.

## Asymptotic notation, informally

CLRS introduces three notations as bounds on a function's rate of growth (pp. 50 to 51). Take `f(n) = 7n³ + 100n² − 20n + 6`. Its highest-order term is `7n³`, so:

- **O (upper bound).** `f` grows no faster than `n³`, so `f(n) = O(n³)`. It is also `O(n⁴)`, since slower growth is still "no faster". Big O is only a ceiling.
- **Ω (lower bound).** `f` grows at least as fast as `n³`, so `f(n) = Ω(n³)`. It is also `Ω(n²)` and `Ω(n)`.
- **Θ (tight bound).** `f` is both `O(n³)` and `Ω(n³)`, so `f(n) = Θ(n³)`. The growth is pinned down to within constant factors.

:::note[Common misreading]
"O(n²)" does not mean "takes about n² steps". It means "takes at most about n² steps, for large enough n". When you want to say the growth is exactly quadratic, say Θ(n²). Interview shorthand uses O for both, but the distinction matters when you reason about lower bounds.
:::

## Formal definitions

CLRS defines each notation as a set of functions (pp. 54 to 55). For a function `g(n)`:

$$O(g(n)) = \{\, f(n) : \exists\, c > 0,\ n_0 > 0 \text{ such that } 0 \le f(n) \le c\,g(n) \text{ for all } n \ge n_0 \,\}$$

$$\Omega(g(n)) = \{\, f(n) : \exists\, c > 0,\ n_0 > 0 \text{ such that } 0 \le c\,g(n) \le f(n) \text{ for all } n \ge n_0 \,\}$$

$$\Theta(g(n)) = \{\, f(n) : \exists\, c_1, c_2 > 0,\ n_0 > 0 \text{ such that } 0 \le c_1 g(n) \le f(n) \le c_2 g(n) \text{ for all } n \ge n_0 \,\}$$

In words, `f` is `O(g)` if beyond some point `n₀` it stays on or below a constant multiple of `g`. `Ω` stays on or above. `Θ` stays between two multiples. A function is `Θ(g)` exactly when it is both `O(g)` and `Ω(g)`.

The book writes `f(n) = O(g(n))` with an equals sign even though it means set membership. Treat it as shorthand for "belongs to".

### Proving a bound: find c and n₀

To show `4n² + 100n + 500 = O(n²)` you need constants `c` and `n₀` with `4n² + 100n + 500 ≤ c·n²` for all `n ≥ n₀`. Divide by `n²`:

$$4 + \frac{100}{n} + \frac{500}{n^2} \le c$$

The left side shrinks as `n` grows, so any `c` above `4` works once `n₀` is large enough. Several choices are valid, and the book lists three (p. 55):

| n₀ | smallest c that works | check |
|----|----------------------|-------|
| 1 | 604 | 4 + 100 + 500 = 604 |
| 10 | 19 | 4 + 10 + 5 = 19 |
| 100 | 5.05 | 4 + 1 + 0.05 = 5.05 |

This is exactly why we may drop the lower-order terms and the coefficient: a big enough `c` absorbs them. The same function is `Ω(n²)` with `c = 4`, so it is `Θ(n²)`.

### Proving a bound is false

Show `n³ − 100n² ≠ O(n²)`. Suppose it were. Then `n³ − 100n² ≤ c·n²` for all large `n`, and dividing by `n²` gives `n − 100 ≤ c`. That fails for every `n > c + 100`, whatever `c` you picked. So no constants exist, and the claim is false. The large negative coefficient does not rescue it: the cubic term wins.

## Worked example: insertion sort

Insertion sort has two nested loops, and the inner `while` runs a data-dependent number of times. CLRS uses it to show the notations working together (pp. 51 to 53):

1. **Upper bound.** The outer loop runs `n − 1` times and the inner loop at most `i − 1 < n` times per pass, so the inner body runs fewer than `n²` times at constant cost each. That is `O(n²)` for every input.
2. **Lower bound.** Put the `n/3` largest values in the first `n/3` slots. Each must pass through all of the middle `n/3` slots, one step at a time, to reach the last third. That is at least `(n/3)(n/3) = n²/9` moves, so the worst case is `Ω(n²)`.
3. **Conclusion.** Worst case is both `O(n²)` and `Ω(n²)`, so it is `Θ(n²)`.

Note what this does not say. It does not claim `Θ(n²)` on all inputs: on sorted input the best case is `Θ(n)`. That leads to the next idea.

## Best, average and worst case

One algorithm can have different costs on different inputs of the same size.

| Case | Meaning | Linear search | Insertion sort |
|------|---------|---------------|----------------|
| Best | cheapest input of size n | `Θ(1)`, target is first | `Θ(n)`, already sorted |
| Worst | most expensive input of size n | `Θ(n)`, target last or missing | `Θ(n²)`, reverse sorted |
| Average | expected cost over a stated input distribution | about `n/2` if the target is equally likely anywhere | about `n²/4` for random order |

Use the worst case by default: it is a guarantee that holds for every input. Quote an average only when you can say what distribution you assume. Notice that O, Ω and Θ describe functions, not cases: you can say "the worst case is Θ(n²)" or "the best case is O(n)". The case and the bound are separate choices.

## Space follows the same rules

Asymptotic notation applies to any growth, including memory (CLRS p. 50). Count the extra memory an algorithm needs beyond its input. `linearSearch` and `binarySearch` above use `O(1)` extra space. A recursive version of binary search would use `O(log n)` stack frames, and merge sort needs `O(n)` for its merge buffer.

## Edge cases and pitfalls

- **Dropping constants too early.** `100n` beats `n²` only after `n > 100`. For small inputs a "worse" order of growth can be faster. Asymptotics tell you what happens as `n` grows, not which is faster at `n = 10`.
- **Mixing up the input size.** For a number `x`, the input size is its digit count, not its value. Looping `x` times is exponential in the number of digits.
- **Counting the wrong operation.** Count the operation that dominates. A loop that does `O(n)` work inside `O(log n)` iterations is not `O(log n)`.
- **Using O as if it were tight.** Saying `binarySearch` is "O(n²)" is true and useless. Give the tightest bound you can prove.
- **Hidden costs in library calls.** `String` concatenation in a loop, `list.remove(0)` and `contains` on a list each hide an `O(n)` inside the loop body.

## Interview use

State the input size, say which case you are analysing, count the dominant operation, and give the tightest bound. For example: "binary search halves the range every comparison, so the worst case is `Θ(log n)` comparisons and `O(1)` space."

Patterns that rely on this directly:

- [Two Pointers](/notes/leetcode-patterns/two-pointers/) turns the all-pairs `O(n²)` search above into one `O(n)` pass.
- [Binary Search Patterns](/notes/leetcode-patterns/binary-search-patterns/) uses the `O(log n)` halving argument.

## Key takeaways

- Measure growth in operations as a function of input size, not seconds.
- Drop constant factors and lower-order terms; a large enough `c` absorbs them.
- `O` is an upper bound, `Ω` a lower bound, `Θ` both.
- Best, average and worst case are different inputs; the notations are different bounds. Do not conflate them.
- Prove a bound by exhibiting `c` and `n₀`; disprove it by showing no constant can work.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Chapter 3: Section 3.1, pp. 50 to 53 (informal notation, insertion sort); Section 3.2, pp. 53 to 55 (formal definitions and the `4n² + 100n + 500` example).
- Bhargava, *Grokking Algorithms*, Chapter 1, pp. 10 to 19 (Big O notation, why speed is measured in growth).
