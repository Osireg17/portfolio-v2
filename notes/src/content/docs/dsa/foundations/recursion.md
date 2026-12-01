---
title: Recursion
description: "Base case, recursive case, the call stack and why recursion costs both time and stack space. Factorial, naive and cached Fibonacci, with a call tree you can step through."
sidebar:
  order: 3
---

A recursive method solves a problem by calling itself on a smaller instance of the same problem. It stops at an instance small enough to answer directly. Trees, divide and conquer, backtracking and dynamic programming are all built on this idea, so it is worth seeing exactly what the machine does.

:::note[The two parts]
Every recursive method needs a **base case** that returns without recursing, and a **recursive case** that reduces the problem and moves strictly closer to a base case. Grokking Algorithms states the same pair (p. 40 to 41), and CLRS uses the same words when it introduces divide and conquer (p. 34).
:::

## The call stack

Each call gets its own **frame** with its own parameters and locals. When `factorial(4)` calls `factorial(3)`, the first call pauses at that line. Its frame stays on the call stack while the new frame runs on top. When a call returns, its frame is popped and the caller resumes with the returned value. Grokking Algorithms walks through the same stack of "half-finished" calls (pp. 42 to 50).

Two phases, always: **descending** until a base case, then **unwinding** as each call returns to its caller.

Step through the walkthrough below. The left side is the call tree, the right side is the stack at that moment. In the first mode `factorial(4)` builds a stack five frames tall before any multiplication happens.

<iframe class="viz" src="/notes/viz/recursion/walkthrough.html" title="Recursion call tree and call stack" loading="lazy" allowfullscreen style="height:900px"></iframe>

## Factorial

$$
n! =
\begin{cases}
1 & n = 0 \\
n \cdot (n-1)! & n > 0
\end{cases}
$$

```java
static long factorial(int n) {
    if (n == 0) return 1;              // base case
    return n * factorial(n - 1);       // recursive case: n - 1 is closer to 0
}
```

Count the work. There are `n + 1` calls and each does constant work besides its recursive call, so the running time satisfies

$$T(n) = T(n-1) + \Theta(1), \qquad T(0) = \Theta(1) \;\Rightarrow\; T(n) = \Theta(n)$$

The stack is `n + 1` frames deep at the base case, so **stack space is also `Θ(n)`**. That is the cost people forget. A loop would use `O(1)` extra space for the same time.

`long` overflows at `21!`, so the code is for illustration. Use `BigInteger` or `Math.multiplyExact` if the input can be large.

## Recursion versus iteration

For simple linear repetition, a loop is usually better:

```java
static long factorialIterative(int n) {
    long result = 1;
    for (int i = 2; i <= n; i++) result *= i;
    return result;
}
```

| | Recursive | Iterative |
|---|---|---|
| Time | `Θ(n)` | `Θ(n)` |
| Extra space | `Θ(n)` stack frames | `Θ(1)` |
| Risk | `StackOverflowError` for large `n` | none |
| Reads like the problem | when the problem is itself recursive | when it is a plain repetition |

Java does not eliminate tail calls, so even a "tail-recursive" version still grows the stack. Anything that can recurse thousands of levels deep needs an explicit stack or a loop.

## When one call becomes two: repeated work

Fibonacci's definition has two recursive calls:

```java
static long fib(int n) {
    if (n < 2) return n;                  // two base cases: fib(0) = 0, fib(1) = 1
    return fib(n - 1) + fib(n - 2);
}
```

Switch to the second mode in the walkthrough. The tree for `fib(5)` has 15 calls, and `fib(3)` is computed twice, `fib(2)` three times. For `fib(6)` there are 25 calls. The call count itself follows `C(n) = C(n−1) + C(n−2) + 1`, so it grows exponentially, about `1.618ⁿ`. The depth of the stack is only `n`, so the **time is exponential but the space is linear**.

### Fixing it with a cache (memoisation)

The calls repeat the same few arguments. Store each answer the first time you compute it and return the stored value afterwards:

```java
static long fibMemo(int n, long[] memo) {
    if (n < 2) return n;
    if (memo[n] != 0) return memo[n];     // already computed
    return memo[n] = fibMemo(n - 1, memo) + fibMemo(n - 2, memo);
}
// call as: fibMemo(n, new long[n + 1])
```

The third mode shows the result: `fib(5)` takes 9 calls instead of 15, and a cached node (marked ↩) returns instantly with no children. Each distinct argument now does its real work once, so time drops to `Θ(n)`. This is the whole idea of top-down [dynamic programming](/notes/leetcode-patterns/dynamic-programming-patterns/): recursion plus a table.

## Shapes of recursion

| Shape | Calls per level | Example |
|-------|-----------------|---------|
| Linear | one | factorial, recursive sum, linked-list traversal |
| Binary / tree | two or more | naive Fibonacci, tree traversal |
| Divide and conquer | split, solve the parts, combine | merge sort, binary search |
| Backtracking | choose, recurse, undo | permutations, subsets |

**Divide and conquer** has three steps (CLRS p. 34): *divide* into smaller instances, *conquer* each recursively (or solve directly at the base case), *combine* the answers. Its running time is described by a recurrence such as merge sort's `T(n) = 2T(n/2) + Θ(n)`, which is the subject of [Recurrence Relations](/notes/dsa/foundations/recurrence-relations/) and the [Master Theorem](/notes/dsa/foundations/master-theorem/).

## How to write a recursive solution

1. **State what the function returns** for any valid input, in one sentence. This is your induction hypothesis.
2. **Write the base case** first: the smallest inputs you can answer without recursing.
3. **Write the recursive case** assuming the function already works on smaller inputs.
4. **Check progress:** every recursive call must be strictly closer to a base case, for every input that reaches it.
5. **Count time and stack depth.** Draw the call tree.

Step 3 is the leap of faith, and it is justified by induction: if the base case is right and the recursive case is right whenever the smaller calls are right, the function is right for all sizes. See [Loop Invariants and Correctness](/notes/dsa/foundations/loop-invariants-and-correctness/) for the same argument applied to loops.

## Edge cases and pitfalls

- **Missing or unreachable base case.** The calls never stop and you get `StackOverflowError`. Having an `if` is not enough: check that every path reaches it.
- **A call that does not make progress.** `f(n)` calling `f(n)`, or `f(n + 1)` when the base case is `n == 0`.
- **Wrong base case boundary.** `fib` needs two base cases. With only `n == 0`, `fib(1)` calls `fib(-1)`.
- **Forgetting to return the recursive result.** The caller gets a default value instead.
- **Ignoring stack depth.** Reporting `O(1)` space for a recursion `n` deep understates the cost.
- **Repeated subproblems.** If the call tree has the same arguments appearing many times, add a cache.
- **Mutating shared state.** In backtracking, undo the change when returning, or the sibling branches see corrupted data.

## Interview use

- Tree problems are recursion on the structure: see [Tree DFS and Subtree Recursion](/notes/leetcode-patterns/tree-dfs-and-subtree-recursion/).
- Generating all subsets, permutations or combinations is [Backtracking](/notes/leetcode-patterns/backtracking/).
- If a recursion has overlapping subproblems, move to [Dynamic Programming](/notes/leetcode-patterns/dynamic-programming-patterns/).
- Always say the stack depth. For a skewed tree it is `O(n)`, for a balanced one `O(log n)`.

## Key takeaways

- Base case plus a recursive case that makes progress.
- Calls descend to a base case, then unwind as they return.
- Time and stack space are different costs. Factorial is `Θ(n)` in both. Naive Fibonacci is exponential in time and linear in space.
- A cache removes repeated subproblems and turns exponential recursion into linear.
- Prefer a loop for plain repetition. Recurse when the problem or the data is recursive.

## References

- Bhargava, *Grokking Algorithms*, Chapter 3, "Base case and recursive case", pp. 40 to 41; "The stack" and the call stack with recursion, pp. 42 to 50.
- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Section 2.3.1, "The divide-and-conquer method", p. 34; merge sort recurrence, p. 41.
