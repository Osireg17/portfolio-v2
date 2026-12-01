---
title: Backtracking
description: Enumerating subsets, permutations, paths and assignments by choosing, exploring and undoing, with an interactive trace and Java.
sidebar:
  order: 23
---

Build a candidate one choice at a time. Explore each choice recursively, then undo it before trying the next. It is a depth-first search over a tree of decisions.

:::note[Correctness invariant]
The current path represents exactly the choices made so far. Every recursive branch extends a valid partial candidate, and you undo a choice before exploring its sibling.
:::

## When to recognise it

- Enumerate all subsets, permutations, combinations, paths or assignments.
- A constraint lets you prune a branch early (N-Queens, Sudoku, Word Search).
- The output is "all valid X" rather than a single count.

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

## Complexity

Θ(n·2ⁿ) time and output storage for n ≥ 1, and O(n) auxiliary stack and path space excluding the output.

## Edge cases and pitfalls

- Empty input yields one empty subset.
- Duplicate values yield duplicate subsets unless you handle them explicitly.
- Forgetting to copy the path, or to undo the choice, corrupts results.

## LeetCode connections

- Subsets (78)
- Permutations (46)
- Combination Sum (39)
- N-Queens (51)
- Word Search (79)
