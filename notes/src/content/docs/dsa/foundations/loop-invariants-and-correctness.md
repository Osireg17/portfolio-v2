---
title: Loop Invariants and Correctness
description: "Prove an algorithm correct with initialization, maintenance and termination. Insertion sort and sorted two-sum, with an interactive walkthrough that checks the invariant at every step."
sidebar:
  order: 6
---

Passing a few examples does not show an algorithm is correct. To show it, you state a property that stays true while the algorithm runs, prove it is never broken, and then use it, together with the reason the algorithm stopped, to get the answer. That property is a **loop invariant**. It is also the most useful tool for designing an algorithm, because the invariant tells you what each step must preserve.

:::note[Three things to show]
**Initialization:** the invariant is true before the first iteration.
**Maintenance:** if it is true before an iteration, it is still true before the next one.
**Termination:** when the loop stops, the invariant plus the reason it stopped gives the result you wanted.
(CLRS p. 20)
:::

It is mathematical induction with a twist: initialization is the base case, maintenance is the inductive step, and the "induction" stops when the loop terminates, instead of going on forever (CLRS p. 20).

## Worked example: insertion sort

Insertion sort keeps a sorted prefix and inserts one new element per pass. The invariant, stated for the loop variable `i` (0-indexed here):

> At the start of each pass for index `i`, `arr[0..i-1]` holds the original first `i` values, now in sorted order.

CLRS states exactly this for its 1-indexed version (pp. 19 to 21).

1. **Initialization.** Before the first pass `i = 1`, so the prefix is the single element `arr[0]`. One element is already sorted and it is the original first element. True.
2. **Maintenance.** The body slides every larger element in the prefix one place right until it finds where `arr[i]` belongs, then writes it there. The result is the original first `i + 1` values in sorted order, which is exactly the invariant for `i + 1`.
3. **Termination.** The `for` loop ends when `i` reaches `arr.length`. Substituting that into the invariant: `arr[0..n-1]`, the whole array, holds the original values in sorted order. That is correctness.

Step through the first mode below. At each top-of-loop frame the page recomputes whether the prefix is sorted and is a rearrangement of the original prefix, and shows ✓ if so. The captions are labelled Initialization, Maintenance and Termination.

<iframe class="viz" src="/notes/viz/loop-invariants-and-correctness/walkthrough.html" title="Loop invariant walkthrough" loading="lazy" allowfullscreen style="height:900px"></iframe>

```java
static int[] insertionSort(int[] a) {
    int[] arr = a.clone();
    for (int i = 1; i < arr.length; i++) {
        // invariant: arr[0..i-1] is the original first i values, sorted
        int key = arr[i];
        int j = i - 1;
        while (j >= 0 && arr[j] > key) {
            arr[j + 1] = arr[j];
            j--;
        }
        arr[j + 1] = key;
    }
    return arr;
}
```

CLRS notes that a fully formal maintenance proof would need its own invariant for the inner `while` loop, and chooses to argue that step informally (p. 21). That is the usual level of detail: formal where it is unclear, informal where it is obvious.

## Worked example: two-sum on a sorted array

You are given a sorted array and want two indices whose values add to `target`. Start `i = 0`, `j = n - 1`. If the sum is too small move `i` right, if too big move `j` left.

```java
static int[] twoSumSorted(int[] a, int target) {
    int i = 0, j = a.length - 1;
    while (i < j) {
        int sum = a[i] + a[j];
        if (sum == target) return new int[] {i, j};
        if (sum < target) i++;
        else j--;
    }
    return new int[0];
}
```

The invariant is a statement about what has **not** been lost:

> If any valid pair exists, both of its indices lie in `[i, j]`.

1. **Initialization.** `[0, n-1]` is the whole array, so every valid pair is inside.
2. **Maintenance.** Suppose `a[i] + a[j] < target`. The array is sorted, so `a[i]` paired with *any* index `≤ j` gives a sum no larger than `a[i] + a[j]`, still below the target. `a[i]` is in no valid pair, so discarding it (`i++`) loses nothing. The case `sum > target` is the mirror image for `a[j]`.
3. **Termination.** Either the pair was found, or `i` and `j` met. In the second case the invariant says any valid pair would have to lie in an empty range, so there is none. Each step shrinks `[i, j]` by one, so the loop ends after at most `n - 1` steps.

Switch to the second mode in the walkthrough, use the "No pair" example, and watch the ✓ at every step. The **sorted** input is exactly what makes the maintenance argument true. Remove that assumption and the proof breaks, which is why the page rejects unsorted input. The [Two Pointers](/notes/leetcode-patterns/two-pointers/) pattern is built on this argument.

## Designing with invariants

The invariant is not only for proofs after the fact. Decide it first and the code often writes itself:

1. State what you want true at the end (the postcondition).
2. Weaken it into something that is easy to make true at the start and can be extended one step at a time. That weakened statement is the invariant.
3. Write the loop body to extend it, and the loop condition so that "invariant and not condition" implies the postcondition.

Binary search is the clearest case. The invariant is "if the target is in the array, it is in `a[lo..hi]`". The initial range is everything, each comparison throws away half without breaking that statement, and when the range is empty the target is absent. Getting `lo`, `hi` and `mid` off by one is the same as stating the invariant inconsistently, see [Binary Search Patterns](/notes/leetcode-patterns/binary-search-patterns/) for the half-open version.

## Other ways to show correctness

| Technique | Use it when | Idea |
|-----------|-------------|------|
| Loop invariant | iterative algorithms | a property preserved by every iteration |
| Induction | recursion, or a property of an integer range | base case, then step from `k` to `k + 1` (Skiena pp. 15 to 17 describes recursion as induction in action) |
| Contradiction | optimality and uniqueness arguments | assume the algorithm is wrong and derive an impossibility |
| Exchange argument | greedy algorithms | swap a part of any optimal solution for the greedy choice without making it worse |
| Counterexample | **disproving** a heuristic | one input where it fails (Skiena pp. 13 to 15) |

Skiena's advice on counterexamples is a good checklist when you doubt a greedy idea: try small instances exhaustively, look for the weakness of "always take the biggest", try ties where everything is equal, and try extremes (p. 14). Failing to find a counterexample is not a proof either: a proof of correctness is still needed (p. 15).

## Edge cases and pitfalls

- **An invariant that is too weak.** "The array is sorted so far" would hold for an algorithm that deleted elements. Insertion sort's invariant also says the prefix holds the *original* values, which excludes that.
- **An invariant that is too strong.** If you cannot make it true on initialization, or the loop body cannot preserve it, weaken it.
- **Checking it at the wrong moment.** The invariant is true at a fixed point, normally the top of the loop before the test. Inside the body it is allowed to be temporarily false, for example mid-shift in insertion sort.
- **Forgetting termination.** A loop that preserves its invariant forever but never stops proves nothing. Show a quantity that strictly decreases, such as `j - i`.
- **Off-by-one in the loop condition.** `i < j` versus `i <= j` changes what "range empty" means, and so which postcondition you can conclude. Re-derive the termination step whenever you change it.
- **Treating tests as proof.** Tests find bugs. An invariant argument shows there are none of a given kind.

## Interview use

Narrate the invariant while you code: "`i` and `j` always bound the range where an answer could still be". Interviewers use this to see whether you understand why the loop is safe. When you hit a bug, check the invariant first: which statement stopped being true, and on which line?

- [Two Pointers](/notes/leetcode-patterns/two-pointers/): the discarded indices are in no valid pair.
- [Sliding Window](/notes/leetcode-patterns/sliding-window/): the window `[l, r]` always satisfies the validity condition.
- [Binary Search Patterns](/notes/leetcode-patterns/binary-search-patterns/): the answer, if present, lies in `[lo, hi)`.

## Key takeaways

- A loop invariant is a property true at the top of every iteration.
- Prove initialization, maintenance and termination. The last uses the invariant together with why the loop stopped.
- It is induction where the step repeats only until the loop ends.
- Choose the invariant first when designing, so each line has a job.
- A good invariant says both what was achieved and what was preserved.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Section 2.1, "Loop invariants and the correctness of insertion sort", pp. 19 to 21 (the three properties are on p. 20 and the insertion-sort proof on p. 21).
- Skiena, *The Algorithm Design Manual*, Section 1.3.3, "Demonstrating incorrectness", pp. 13 to 15; Section 1.4, "Induction and recursion", pp. 15 to 17.
