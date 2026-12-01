---
title: Backtracking
description: Enumerating subsets, permutations, paths and assignments by choosing, exploring and undoing, with an interactive trace and Java and Python.
sidebar:
  order: 16
---

Build a candidate one choice at a time. Explore each choice recursively, then undo it before trying the next. It is a depth-first search over a tree of decisions.

## Revision

| Recall | Check |
|--------|-------|
| Recognise | Enumerate valid choices, paths, subsets, or assignments |
| Avoid when | Only an aggregate count or optimum is needed and repeated states admit DP. |
| Template | Choose; recurse; undo; copy at a complete answer. |
| Cost | Output-sensitive, often exponential / O(depth) excluding output |
| Pitfall | Shared mutable paths need copying at output. |

## Learning

:::note[Correctness invariant]
The current path represents exactly the choices made so far. Every recursive branch extends a valid partial candidate, and you undo a choice before exploring its sibling.
:::

## When to recognise it

- Enumerate all subsets, permutations, combinations, paths or assignments.
- A constraint lets you prune a branch early (N-Queens, Sudoku, Word Search).
- The output is "all valid X" rather than a single count.

### Why the algorithm follows

Define a partial candidate and the next choice. Make one choice, recurse, then undo it; prune only when no completion can be valid.

## Worked example

`[1, 2]` produces `[]`, `[2]`, `[1]`, `[1, 2]` by deciding to exclude or include each element in turn:

| Decision on 1 | Decision on 2 | Subset |
|---------------|---------------|--------|
| exclude | exclude | `[]` |
| exclude | include | `[2]` |
| include | exclude | `[1]` |
| include | include | `[1, 2]` |

Every leaf of the decision tree is one decision sequence. Copy the path at the leaf, because later backtracking mutates it.

## Interactive visualisation

Watch the decision tree grow as the recursion runs. Each value is either left out or taken, every leaf is one finished subset, and after both branches the choice is undone so the next sibling starts clean. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/backtracking/walkthrough.html" title="backtracking walkthrough" loading="lazy" allowfullscreen style="height:740px"></iframe>

## Java implementation

```java
public static java.util.List<java.util.List<Integer>> subsets(int[] a) {
    var out = new java.util.ArrayList<java.util.List<Integer>>();
    visit(a, 0, new java.util.ArrayList<>(), out);
    return out;
}

private static void visit(int[] a, int i, java.util.List<Integer> path,
                          java.util.List<java.util.List<Integer>> out) {
    if (i == a.length) {
        out.add(new java.util.ArrayList<>(path));   // copy at the leaf
        return;
    }
    visit(a, i + 1, path, out);                      // exclude a[i]
    path.add(a[i]);                                  // include a[i]
    visit(a, i + 1, path, out);
    path.remove(path.size() - 1);                    // undo
}
```

### Python equivalent

```python
def subsets(values):
    answer = []
    path = []

    def visit(i):
        if i == len(values):
            answer.append(path.copy())
            return
        visit(i + 1)
        path.append(values[i])
        visit(i + 1)
        path.pop()

    visit(0)
    return answer
```

## Complexity

Θ(n·2ⁿ) time and output storage for n ≥ 1, and O(n) auxiliary stack and path space excluding the output.

## Edge cases and pitfalls

- Empty input yields one empty subset.
- Duplicate values yield duplicate subsets unless you handle them explicitly.
- Forgetting to copy the path, or to undo the choice, corrupts results.

## Derive a search tree

Define a node as the current partial answer plus the next unprocessed choice. For subsets, each level chooses exclude or include; after the last index, copy the path. For permutations, choose one unused value at each level. For constrained assignments, reject a partial answer as soon as it cannot be completed. Pruning is safe only when the rejected branch contains no valid solution.

| Goal | State and choice | Pitfall |
|------|------------------|---------|
| Subsets | Index and current path; exclude/include | Duplicate input values create duplicate subsets unless handled. |
| Permutations | Used positions and current ordering | Marking by value wrongly merges duplicate positions. |
| Combination Sum | Start index, remaining target, current path | Allow reuse only when the problem permits it. |
| Word Search | Grid cell, visited cells, word position | Restore visited state when returning from a branch. |

Enumerating `2^n` subsets also produces Θ(n·2ⁿ) total output elements in the worst case; pruning cannot remove that output cost when every subset is valid. If only the number or best score is needed and states repeat, consider [dynamic programming](/notes/leetcode-patterns/dynamic-programming-patterns/).

### Variant: combination sum with pruning

For positive candidates that can be reused, sort them and carry the first allowed index plus the remaining target. A candidate larger than the remainder cannot lead to a valid continuation. Pass the same index on recursion to permit reuse; pass `j + 1` instead when reuse is forbidden. The duplicate skip below treats equal candidate values as one choice.

```java
public static java.util.List<java.util.List<Integer>> combinationSum(int[] candidates, int target) {
    int[] sorted = candidates.clone();
    java.util.Arrays.sort(sorted);
    for (int x : sorted) if (x <= 0) throw new IllegalArgumentException();
    var out = new java.util.ArrayList<java.util.List<Integer>>();
    combine(sorted, 0, target, new java.util.ArrayList<>(), out);
    return out;
}

private static void combine(int[] a, int start, int remaining, java.util.List<Integer> path,
                            java.util.List<java.util.List<Integer>> out) {
    if (remaining == 0) {
        out.add(new java.util.ArrayList<>(path));
        return;
    }
    for (int j = start; j < a.length && a[j] <= remaining; j++) {
        if (j > start && a[j] == a[j - 1]) continue;
        path.add(a[j]);
        combine(a, j, remaining - a[j], path, out);
        path.remove(path.size() - 1);
    }
}
```

### Python equivalent

```python
def combination_sum(candidates, target):
    values = sorted(candidates)
    if any(value <= 0 for value in values):
        raise ValueError('candidates must be positive')
    answer = []
    path = []

    def visit(start, remaining):
        if remaining == 0:
            answer.append(path.copy())
            return
        for j in range(start, len(values)):
            value = values[j]
            if value > remaining:
                break
            if j > start and value == values[j - 1]:
                continue
            path.append(value)
            visit(j, remaining - value)
            path.pop()

    visit(0, target)
    return answer
```

For target 0, both versions return the one empty combination. The number of explored paths can be exponential; output copying adds work proportional to the solutions returned.

## LeetCode connections

These stages describe a learning progression, not LeetCode’s official difficulty.

### Fundamentals

- Subsets (78)

### Intermediate

- Permutations (46)
- Combination Sum (39)
- Word Search (79)

### Advanced

- N-Queens (51)
