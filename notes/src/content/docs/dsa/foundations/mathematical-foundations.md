---
title: Mathematical Foundations
description: "The maths behind algorithm analysis: exponents and logarithms, summations, induction, sets and counting, and modular arithmetic, each tied to where it appears in algorithms, with tested Java."
sidebar:
  order: 7
---

Algorithm analysis uses a small set of mathematical tools over and over. This page collects them with the reason each one shows up: logarithms for halving, summations for loops, induction for proofs, counting for search spaces, and modular arithmetic for hashing and cyclic indices.

:::note[What to take from this page]
When an algorithm repeatedly **halves**, expect a logarithm. When it **loops inside a loop**, write the cost as a summation. When you need to **prove** something about all `n`, use induction. When you need to know how big a **search space** is, count it.
:::

## 1. Exponents and logarithms

A logarithm undoes an exponent:

$$\log_b x = y \iff b^y = x \qquad \text{for example } \log_2 8 = 3 \text{ because } 2^3 = 8$$

| Rule | Identity |
|------|----------|
| Product of powers | `aᵐ · aⁿ = aᵐ⁺ⁿ` |
| Power of a power | `(aᵐ)ⁿ = aᵐⁿ` |
| Log of a product | `log_b(xy) = log_b x + log_b y` |
| Log of a power | `log_b(xᵏ) = k · log_b x` |
| Change of base | `log_b x = log_a x / log_a b` |

By change of base, logarithms to different fixed bases differ only by a constant factor, so in asymptotic notation the base does not matter: `Θ(log₂ n) = Θ(log₁₀ n)` (Skiena pp. 52 to 54). That is why we write `log n` without a base.

### Where logarithms appear

**Repeated halving (binary search).** Halving `n` repeatedly gives `n/2ᵏ` after `k` steps. It reaches 1 when `2ᵏ ≥ n`, so `k = ⌈log₂ n⌉`. A thousand elements need about 10 halvings, a million about 20 (Skiena p. 49).

**Trees.** The number of leaves of a binary tree doubles with each extra level, so a tree with `n` leaves has height `log₂ n`. A tree with `d` children per node has height `log_d n`. Short trees can hold very many leaves, which is why balanced trees give `O(log n)` operations (Skiena pp. 49 to 50).

**Bits.** To tell `n` different possibilities apart you need `log₂ n` bits, because each added bit doubles the number of patterns (Skiena p. 50). For the exact count of bits in a positive integer `n`, the formula is `⌊log₂ n⌋ + 1`. When an algorithm's input is a number, its size is this bit count, not the value of `n`.

```java
/** Number of bits needed to write n >= 1 in binary: floor(log2 n) + 1. */
static int bitLength(long n) {
    int bits = 0;
    while (n > 0) { n >>= 1; bits++; }
    return bits;
}

/** Halvings needed to get from n down to 1: floor(log2 n). */
static int halvings(long n) {
    int steps = 0;
    while (n > 1) { n /= 2; steps++; }
    return steps;
}
```

Checked against `Long.numberOfLeadingZeros` for every `n` below 100,000: `bitLength(1000) = 10` and `halvings(1000) = 9`.

**Fast exponentiation.** Computing `xⁿ` by `n` multiplications is `Θ(n)`. Squaring instead gives `x^{2k} = (x^k)²`, so the exponent halves each time and only `O(log n)` multiplications are needed (Skiena p. 50). With a modulus this is the standard `powMod`, shown below.

## 2. Summations

A loop's total cost is the sum of the costs of its iterations. Writing it as a summation lets you evaluate it exactly (CLRS Appendix A, pp. 1139 to 1143).

| Series | Value |
|--------|-------|
| Constant | `Σᵢ₌₁ⁿ 1 = n` |
| Arithmetic | `Σᵢ₌₁ⁿ i = n(n+1)/2` |
| Squares | `Σᵢ₌₁ⁿ i² = n(n+1)(2n+1)/6` |
| Geometric | `Σₖ₌₀ⁿ xᵏ = (xⁿ⁺¹ − 1)/(x − 1)` for `x ≠ 1` (CLRS A.6, p. 1142) |
| Infinite geometric | `Σₖ₌₀^∞ xᵏ = 1/(1 − x)` for `|x| < 1` (CLRS A.7, p. 1142) |
| Harmonic | `Hₙ = 1 + 1/2 + … + 1/n = ln n + O(1)` (CLRS A.8 to A.9, p. 1142) |

### Summations in loops

```java
for (int i = 0; i < n; i++) {
    for (int j = 0; j <= i; j++) {
        work();                      // runs 1 + 2 + ... + n times in total
    }
}
```

The inner loop runs `1, 2, …, n` times, so the total is `n(n+1)/2 = Θ(n²)`. This is the same sum CLRS uses for insertion sort (p. 1139).

### Three sums worth recognising

- **Geometric, growing:** `1 + 2 + 4 + … + 2^{k} = 2^{k+1} − 1`. The last term dominates. This is why doubling an array is cheap overall, see [Amortised Analysis](/notes/dsa/foundations/amortised-analysis/), and why the leaf level of a recursion tree can dominate.
- **Geometric, shrinking:** `n + n/2 + n/4 + … < 2n`. A shrinking series is dominated by its first term. It is the reason building a heap bottom-up is `O(n)`, not `O(n log n)`.
- **Harmonic:** `n/1 + n/2 + … + n/n = n · Hₙ = Θ(n log n)`. It appears in the sieve of Eratosthenes and in some randomised analyses.

## 3. Mathematical induction

Induction proves a statement `P(n)` for every integer from some starting value:

1. **Base case:** prove `P` for the starting value.
2. **Inductive hypothesis:** assume `P(k)`.
3. **Inductive step:** use the assumption to prove `P(k + 1)`.

### Worked proof: sum of the first n integers

Claim: `1 + 2 + … + n = n(n+1)/2`.

- **Base case** `n = 1`: left side `1`, right side `1·2/2 = 1`. ✓
- **Hypothesis:** assume `1 + 2 + … + k = k(k+1)/2`.
- **Step:** add `k + 1` to both sides:

$$\frac{k(k+1)}{2} + (k+1) = \frac{(k+1)(k+2)}{2}$$

That is the formula for `k + 1`. So the claim holds for all `n ≥ 1`.

The hypothesis is something you *assume* while proving the step. The step must show that truth at `k` implies truth at `k + 1`. A proof with a base case but no real step, or a step without a base case, proves nothing.

Induction is the same idea as recursion: a base case plus a step that reduces to a smaller case (Skiena p. 15). It also underlies loop invariants, see [Loop Invariants and Correctness](/notes/dsa/foundations/loop-invariants-and-correctness/), and the substitution method in [Recurrence Relations](/notes/dsa/foundations/recurrence-relations/).

## 4. Sets, functions and counting

A **set** is a collection of distinct elements. For sets `A` and `B`:

| Operation | Notation | Meaning |
|-----------|----------|---------|
| Membership | `x ∈ A` | `x` is in `A` |
| Subset | `A ⊆ B` | every element of `A` is in `B` |
| Union | `A ∪ B` | in `A` or `B` or both |
| Intersection | `A ∩ B` | in both |
| Difference | `A \ B` | in `A` but not `B` |
| Cardinality | `\|A\|` | number of elements |

A **function** maps each element of its domain to exactly one output. In analysis, `T(n)` and `S(n)` are functions from input size to time and space.

### Counting search spaces

Counting tells you how large a brute-force search is, and so whether it is feasible. The basic rule is the multiplication principle: if one choice can be made in `a` ways and an independent second in `b` ways, the pair can be made in `a · b` ways.

| Object | Count | Example |
|--------|-------|---------|
| Orderings of `n` distinct items | `n!` | 3 items → 6 orderings |
| Ordered choices of `r` from `n` (permutations) | `n!/(n−r)!` | `P(5,2) = 20` |
| Unordered choices of `r` from `n` (combinations) | `n!/(r!(n−r)!)` | `C(5,2) = 10` |
| Subsets of an `n`-element set (the power set) | `2ⁿ` | 3 items → 8 subsets |

Ask "does order matter?" first. Assigning gold and silver medals among 5 people is a permutation (20), choosing two team members is a combination (10), and picking any subset is `2ⁿ`.

These counts are the reason exhaustive search is only practical for small inputs: generating all subsets is `Θ(2ⁿ)`, all orderings is `Θ(n!)`, as in the growth chart on [Algorithm Analysis](/notes/dsa/foundations/algorithm-analysis-and-asymptotic-notation/). They also bound [Backtracking](/notes/leetcode-patterns/backtracking/) problems. The reference for sets is CLRS Appendix B (from p. 1152) and for counting Appendix C (from p. 1177).

## 5. Modular arithmetic

`a mod m` is the remainder of dividing `a` by the modulus `m`, and `a ≡ b (mod m)` means they have the same remainder. Addition and multiplication can be reduced at every step, which keeps numbers small:

$$(a + b) \bmod m = \big((a \bmod m) + (b \bmod m)\big) \bmod m$$

$$(a \cdot b) \bmod m = \big((a \bmod m)\cdot(b \bmod m)\big) \bmod m$$

Uses include cyclic array indices, clock arithmetic, hashing (`hash % capacity`), and counting problems that ask for the answer "modulo 10⁹ + 7". CLRS develops it in Section 31.3 (from p. 915).

### Java's `%` is a remainder, not a modulus

For a negative left operand Java's `%` returns a negative result. For a non-negative residue, normalise:

```java
/** value mod m with a result in [0, m), for m > 0. Same as Math.floorMod. */
static int mod(int value, int m) { return ((value % m) + m) % m; }
```

`-7 % 3` is `-1` in Java but `mod(-7, 3)` is `2`. This bites in circular buffers and hash tables when an index goes below zero. You can also call `Math.floorMod(-7, 3)`.

### Modular exponentiation

Squaring while reducing at every step computes `baseᵉˣᵖ mod m` in `O(log exp)` multiplications:

```java
/** base^exp mod m by repeated squaring, O(log exp) multiplications. */
static long powMod(long base, long exp, long m) {
    long result = 1 % m;
    base %= m;
    while (exp > 0) {
        if ((exp & 1) == 1) result = result * base % m;   // this bit of exp is set
        base = base * base % m;                           // square for the next bit
        exp >>= 1;
    }
    return result;
}
```

Checked against `BigInteger.modPow` on 5,000 random inputs. The products `result * base` can reach `m²`, so for `m` above about `3 × 10⁹` this overflows a `long`. Use `Math.multiplyHigh`, `BigInteger` or 128-bit arithmetic there.

## 6. Growth order cheat sheet

For large `n`:

$$1 \prec \log n \prec n \prec n \log n \prec n^2 \prec n^3 \prec 2^n \prec n!$$

| Expression | Order |
|-----------|-------|
| Any constant | `Θ(1)` |
| `log_a n`, fixed `a > 1` | `Θ(log n)` |
| `n + n²`, or `n(n+1)/2` | `Θ(n²)` |
| `nᵏ`, fixed `k > 0` | `Θ(nᵏ)` |
| `2ⁿ` | exponential |
| `n!` | factorial |

Exponentials eventually beat every fixed power: `2ⁿ` outgrows `n¹⁰⁰`, just later than it outgrows `n²`.

## Edge cases and pitfalls

- **Log of a non-power.** `⌊log₂ n⌋ + 1` bits, not `log₂ n`. Round carefully when the exact count matters.
- **Logarithm base in exponents.** `n^{log₂ 3}` and `n^{log₃ 3}` are different, because the base lives in the exponent. Only in `Θ(log n)` can you ignore it.
- **Counting with and without repetition.** `n!` assumes distinct items. With repeated values the number of distinct orderings is smaller.
- **Integer overflow.** `n * (n + 1) / 2` overflows `int` once `n` passes about 46,000, because the product is formed first. Use `long`.
- **Forgetting `0! = 1`** and the empty sum `= 0`.
- **Using induction without a base case**, or a hypothesis that you try to *prove* instead of assume.

## Key takeaways

- Halving gives logarithms. Nested loops give summations. Proofs over all `n` use induction.
- Fixed-base logarithms are the same order of growth.
- Geometric series are dominated by their largest term, growing or shrinking.
- Count first: `n!`, `2ⁿ`, permutations and combinations tell you how big a brute force is.
- In Java use `Math.floorMod` or `((x % m) + m) % m` for a non-negative remainder, and `long` for intermediate products.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Appendix A, "Summations", pp. 1139 to 1150 (geometric and harmonic series on p. 1142); Appendix B, "Sets, Etc." from p. 1152; Appendix C, "Counting and Probability" from p. 1177; Section 31.3, "Modular arithmetic", from p. 915.
- Skiena, *The Algorithm Design Manual*, Section 2.6, "Summations", pp. 46 to 48; Section 2.7, "Logarithms and their applications", pp. 48 to 52 (binary search, trees, bits, fast exponentiation); Section 2.8, "Properties of logarithms", pp. 52 to 54.
