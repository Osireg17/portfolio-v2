---
title: Problem-Solving Techniques
description: "A repeatable method for turning an unfamiliar problem into a correct, efficient algorithm: restate, read the constraints, brute force first, find the waste, pick a structure, prove it, test the edges. With a constraints-to-complexity explorer."
sidebar:
  order: 8
---

The pages before this one gave you the tools: growth rates, recurrences, loop invariants. This page is the process for using them on a problem you have never seen. The patterns that follow in [LeetCode Patterns](/notes/leetcode-patterns/) are specific techniques. This is the general method that gets you to them.

:::note[The core idea]
Do not start by guessing an algorithm. Establish what the problem requires, what the constraints allow, and what a correct solution must preserve. Then build a simple correct solution and improve it by removing a specific, named source of wasted work.
:::

## The workflow

1. **Restate** the problem precisely: inputs, output, objective.
2. **Read the constraints** and decide the complexity you need.
3. **Write a brute force**, even if it is too slow. It is your baseline and your test oracle.
4. **Find the waste**: the repeated or discarded work.
5. **Pick a structure or property** that removes the waste.
6. **Prove** the optimisation does not lose answers (an invariant).
7. **Test the edges**, then re-analyse time and space.

The workflow is a synthesis for these notes, built on ideas from Skiena Chapter 1 and CLRS Chapter 2, not a quoted framework from either book.

## 1. Understand the specification

Write down:

- **Input:** what values, in what form?
- **Output:** exactly what must be returned? Any valid answer, the best one, a count, or all of them?
- **Constraints:** sizes, ranges, guarantees.
- **Edge cases:** empty, one element, duplicates, negative values, maximum size.

Skiena warns about two traps when specifying a problem. One is an **ill-defined question** ("the best route" is meaningless until you say best by what). The other is a **compound goal** that tries to optimise two things at once (p. 12). Fix both before you design anything.

Restate it in one precise sentence. "Given an array and a target, decide whether two *different indices* `i`, `j` satisfy `A[i] + A[j] = target`." Notice the words "different indices": they decide whether `[3]` with target `6` is a yes or a no.

### Separate requirements from assumptions

| Question to ask | Why it matters |
|-----------------|----------------|
| Are duplicates allowed? | whether equal values can form a pair |
| Must the two indices differ? | stops you using one element twice |
| Is the input sorted? | may unlock two pointers or binary search |
| Can there be no answer? | defines the failure result |
| May I modify the input? | allows in-place techniques |
| Are values negative? | breaks prefix-sum or greedy assumptions |

Use only guarantees the statement actually gives. Skiena makes the related point that narrowing the allowed inputs until a correct and efficient algorithm exists is an honourable technique, but you must say you are doing it (p. 12).

## 2. Let the constraints choose the complexity

The input size tells you which complexity classes are even possible. As a rough rule, around 10⁸ basic operations fit in about a second. Drag `n` below and change the budget.

<iframe class="viz" src="/notes/viz/problem-solving-techniques/constraints.html" title="Constraints to complexity explorer" loading="lazy" style="height:520px"></iframe>

| `n` up to | Look for |
|-----------|----------|
| about 10 to 20 | exponential or factorial: backtracking, subsets, permutations |
| a few hundred | `O(n³)`, such as triple loops or a DP over three indices |
| a few thousand | `O(n²)`: pairs, 2D DP |
| 10⁵ to 10⁶ | `O(n)` or `O(n log n)`: hashing, sorting, heaps, two pointers, binary search |
| 10⁹ or more | `O(log n)` or a formula: binary search on the answer, maths |

These are heuristics, not limits. Constants, the language and the work per step all move the line. Use the table to *reject* approaches early. It never replaces a correctness argument. Name the right size variable for the problem: `n` for an array, `n` and `m` for two strings, `V` and `E` for a graph, rows and columns for a matrix.

## 3. Start with a simple correct solution

A brute force shows you the candidate space, gives you something correct to compare against, and exposes the repeated work. It is also a legitimate answer for small inputs. For two-sum:

```java
static boolean twoSumBruteForce(int[] numbers, int target) {
    for (int i = 0; i < numbers.length; i++) {
        for (int j = i + 1; j < numbers.length; j++) {
            if (numbers[i] + numbers[j] == target) return true;
        }
    }
    return false;
}
```

Every pair of distinct positions is tried once. That is `O(n²)` time and `O(1)` extra space. Keep this function: when you write a faster version, run both on random inputs and check that they agree. That is the cheapest strong test you can write.

## 4. Find the source of the waste

An optimisation should remove a specific kind of unnecessary work. Ask what the brute force repeats or throws away:

- Searching for the same value again and again.
- Recomputing the same subproblem ([Recursion](/notes/dsa/foundations/recursion/) shows `fib` doing this).
- Re-scanning elements already examined.
- Exploring candidates that can already be ruled out.
- Using a data structure whose operation is expensive for this task.

In two-sum, the inner loop is a *search* for the value `target − numbers[i]`. Searching is what a hash set or a sorted array makes cheap.

## 5. Choose a structure or a property

| You need | Consider | Typical cost |
|----------|----------|--------------|
| "Have I seen this?" | hash set | expected `O(1)` |
| Value to information | hash map | expected `O(1)` |
| Last in, first out | stack | `O(1)` push, pop |
| First in, first out | queue | `O(1)` enqueue, dequeue |
| Repeated min or max | heap | `O(log n)` insert and remove |
| Ordered data with search | balanced tree | `O(log n)` |
| Index access | array | `O(1)` |

Bounds are typical under standard assumptions. Hash maps have worst cases worse than their expected cost. The [Hashing and Frequency Maps](/notes/leetcode-patterns/hashing-and-frequency-maps/), [Monotonic Stack](/notes/leetcode-patterns/monotonic-stack/) and [Heap and Top K](/notes/leetcode-patterns/heap-and-top-k/) patterns apply these.

Or look for a **property of the input** to exploit: sorted order, a monotonic condition, a bounded value range, a recursive structure.

## 6. Use invariants to justify the optimisation

Two-sum on a **sorted** array uses two pointers, `i` at the start and `j` at the end. If the sum is too small, move `i` right. If too big, move `j` left. The invariant that makes this safe is "if any valid pair exists, it lies inside `[i, j]`". Every discarded index is in no valid pair, so nothing is lost. The full proof, with initialization, maintenance and termination, is on [Loop Invariants and Correctness](/notes/dsa/foundations/loop-invariants-and-correctness/).

| Approach | Time | Extra space | Condition |
|----------|------|-------------|-----------|
| Brute force | `O(n²)` | `O(1)` | none |
| Hash set of seen values | expected `O(n)` | `O(n)` | expected `O(1)` hash operations |
| Two pointers | `O(n)` | `O(1)` | input must be sorted |

Which to pick depends on what you are allowed to do. If you may not sort and indices must be returned, the hash set wins. If the input is already sorted, two pointers uses no extra space.

## 7. Prove, do not just test

A passing example is not a proof. Tools, matched to the algorithm:

- **Loop invariant:** a property kept by every iteration.
- **Induction:** for recursion and integer ranges (Skiena p. 15 to 17).
- **Contradiction:** assume the algorithm is wrong and derive a conflict.
- **Exchange argument:** show that swapping a part of any solution for your greedy choice does not make it worse.
- **Case analysis:** enumerate the outcomes and show each is handled.

To *disprove* an idea, find a counterexample. Skiena's tips: try small cases exhaustively, hunt for the weakness of "always take the biggest", try ties where everything is equal, and try extremes (p. 14). He also separates **algorithms**, which always give a correct answer, from **heuristics**, which usually do well but come with no guarantee (p. 8). Know which one you are writing.

## 8. Test the edges systematically

| Category | Example for two-sum |
|----------|---------------------|
| Empty input | `[]` |
| Single element | `[5]`, target `10` (no reuse of one element) |
| Two elements | `[2, 7]` |
| Duplicates | `[3, 3]`, target `6` |
| Negatives | `[-4, 1, 3]` |
| All equal | `[2, 2, 2, 2]` |
| No answer | `[1, 2, 4]`, target `20` |
| Many answers | `[1, 2, 3, 4]`, target `5` |
| Extreme values | values near `Integer.MAX_VALUE` (overflow of the sum) |

Also check off-by-one loop bounds, accidental mutation of the input, and `null` if allowed. For overflow, widen to `long`: `(long) a + b`.

## 9. Optimise safely

1. Keep the known-correct baseline.
2. Name the operation that dominates the cost.
3. Find the input property that avoids it.
4. Choose the algorithm or structure that uses the property.
5. Prove the change cannot discard a valid answer.
6. Re-derive time **and** space.
7. Compare against the baseline on random inputs.

If your first working solution already meets the constraints, stop. A simpler solution that is fast enough is better than a clever one that is not needed.

## Common mistakes

| Mistake | Instead |
|---------|---------|
| Coding before the specification is clear | restate inputs, outputs, objective |
| Ignoring the constraints | use them to rule out approaches |
| Assuming a property (sorted, unique, non-empty) | use only what is guaranteed |
| Optimising before you have a correct baseline | write the brute force first |
| Discarding candidates without a reason | state the invariant |
| Testing only typical inputs | include empty, duplicate, extreme |
| Ignoring space | count extra structures, copies and recursion depth |
| Treating one passing example as proof | argue correctness |
| Over-engineering | prefer the simplest approach that meets the constraints |

## Interview use

Say the workflow out loud. "I'll restate it, check the constraints, start with the brute force and its cost, then see where it repeats work." Interviewers are listening for that structure as much as for the final code. Ask clarifying questions about the guarantees (sorted? duplicates? can I modify the input?) before writing, because the answer often selects the technique. Then walk to the matching pattern in [LeetCode Patterns](/notes/leetcode-patterns/): [Two Pointers](/notes/leetcode-patterns/two-pointers/) for the sorted version of two-sum, [Hashing and Frequency Maps](/notes/leetcode-patterns/hashing-and-frequency-maps/) for the unsorted version.

## Key takeaways

- Turn the problem into precise inputs, outputs, constraints and assumptions.
- Let the input size choose the complexity class you aim for.
- Build a correct brute force first. It is your baseline and your test oracle.
- Name the exact repeated or wasted work, then choose a structure or property that removes it.
- Justify every discarded candidate with an invariant.
- Prove and test. Passing examples are evidence, not proof.
- Stop optimising when the constraints are met.

## References

- Skiena, *The Algorithm Design Manual*, Chapter 1: algorithms versus heuristics, p. 8; reasoning about correctness and specifying problems, pp. 11 to 13; demonstrating incorrectness with counterexamples, pp. 13 to 15; induction and recursion, pp. 15 to 17; modelling the problem, p. 19.
- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Section 2.1, loop invariants, pp. 19 to 21, and Chapter 3, growth of functions.
