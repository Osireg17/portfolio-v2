---
title: Backtracking
description: "Enumerating subsets, permutations, combinations, placements and paths by choosing, exploring and undoing, with duplicate handling and pruning, an interactive trace, Java and Python."
sidebar:
  order: 23
---

Build a candidate one choice at a time. Explore each choice recursively, then undo it before trying the next. Backtracking is a depth-first search over a tree of decisions, and it is the standard way to list every valid solution.

:::note[Correctness invariant]
At every call, `path` holds exactly the choices made so far on the way from the root, and every choice still available is a legal extension of it. A choice is undone before its sibling is tried, so each branch starts from the same state its parent had. A solution is recorded as a copy, because `path` keeps changing.
:::

## When to recognise it

- "Return all ...": subsets, permutations, combinations, partitions, valid parentheses, board placements.
- The input is small (`n` up to about 10 to 20), because the answer can be exponential.
- You build a solution step by step, and a partial solution can be rejected early (N-Queens, Sudoku, Word Search).
- The statement forbids reusing an element, or asks for each combination once even though the input has duplicates.

## When to use something else

- **Only a count, a minimum or a yes/no is needed** and subproblems repeat. Use [dynamic programming](/notes/leetcode-patterns/dynamic-programming-patterns/), which does not enumerate.
- **A greedy rule is provably correct.** Skip the search.
- **The problem is a search for a shortest path.** Use [BFS](/notes/leetcode-patterns/graph-bfs-and-dfs/).
- **Constraints are large** (`n` up to `10^5`). Enumeration cannot work, so the intended solution is something else.

## How to derive it

1. **Define a partial solution** (`path`) and what counts as complete.
2. **Define the choices at each step.** For subsets, include or exclude the next value. For permutations, any unused value. For combinations, any value from a start index onwards.
3. **Write the base case.** Record the path when it is complete (or at every node, for subsets).
4. **Loop over choices:** make the choice, recurse, undo the choice.
5. **Prune.** Stop a branch as soon as it cannot lead to a valid answer: a sum already too big, a queen already attacked, a letter that does not match.
6. **Prevent duplicates** with a start index (so combinations are not generated in two orders), or by sorting and skipping repeats at the same depth.

The three templates differ only in step 2:

| Problem | Choice at each step | Loop starts at | Record when |
|---------|--------------------|----------------|-------------|
| Subsets | Include or exclude `a[i]` | `i` (binary) or `start` (loop form) | At every node, or at the leaves |
| Combinations | Any element from `start` onwards | `start`, then recurse with `i + 1` (or `i` if reuse is allowed) | The target is met |
| Permutations | Any unused element | `0`, skipping used ones | The path has `n` elements |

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

The code below assumes `import java.util.*;` in Java. Python needs no imports.

## Template: subsets (include or exclude)

```java
static List<List<Integer>> subsets(int[] a) {
    List<List<Integer>> out = new ArrayList<>();
    visit(a, 0, new ArrayList<>(), out);
    return out;
}

static void visit(int[] a, int i, List<Integer> path, List<List<Integer>> out) {
    if (i == a.length) {
        out.add(new ArrayList<>(path));              // copy at the leaf
        return;
    }
    visit(a, i + 1, path, out);                      // exclude a[i]
    path.add(a[i]);                                  // include a[i]
    visit(a, i + 1, path, out);
    path.remove(path.size() - 1);                    // undo
}
```

```python
def subsets(a):
    out, path = [], []

    def visit(i):
        if i == len(a):
            out.append(path[:])                      # copy at the leaf
            return
        visit(i + 1)                                 # exclude a[i]
        path.append(a[i])                            # include a[i]
        visit(i + 1)
        path.pop()                                   # undo

    visit(0)
    return out
```

`Θ(n · 2ⁿ)` time and output size, `O(n)` extra space for the recursion and path.

## Duplicates: sort, then skip repeats at the same depth

With input `[1, 2, 2]`, the plain version lists `[1, 2]` twice. Sort the input, loop over choices from a start index, and skip a value equal to the previous one **at the same depth**.

```java
static List<List<Integer>> subsetsWithDup(int[] nums) {
    Arrays.sort(nums);                               // equal values become adjacent
    List<List<Integer>> out = new ArrayList<>();
    go(nums, 0, new ArrayList<>(), out);
    return out;
}

static void go(int[] nums, int start, List<Integer> path, List<List<Integer>> out) {
    out.add(new ArrayList<>(path));                  // every node is a valid subset
    for (int i = start; i < nums.length; i++) {
        if (i > start && nums[i] == nums[i - 1]) continue;   // skip a repeat at the same depth
        path.add(nums[i]);
        go(nums, i + 1, path, out);
        path.remove(path.size() - 1);
    }
}
```

```python
def subsets_with_dup(nums):
    nums = sorted(nums)                              # equal values become adjacent
    out, path = [], []

    def go(start):
        out.append(path[:])                          # every node is a valid subset
        for i in range(start, len(nums)):
            if i > start and nums[i] == nums[i - 1]:
                continue                             # skip a repeat at the same depth
            path.append(nums[i])
            go(i + 1)
            path.pop()

    go(0)
    return out
```

The condition is `i > start`, not `i > 0`. Using the same value again at a deeper level is fine (`[2, 2]`), and only choosing it twice for the same position is a duplicate.

## Template: permutations

Use a `used` array so each element appears once per path. With duplicates, sort first and refuse to use a value before its identical predecessor, so equal values are always placed in their original order.

```java
static List<List<Integer>> permuteUnique(int[] nums) {
    Arrays.sort(nums);
    List<List<Integer>> out = new ArrayList<>();
    permute(nums, new boolean[nums.length], new ArrayList<>(), out);
    return out;
}

static void permute(int[] nums, boolean[] used, List<Integer> path, List<List<Integer>> out) {
    if (path.size() == nums.length) { out.add(new ArrayList<>(path)); return; }
    for (int i = 0; i < nums.length; i++) {
        if (used[i]) continue;
        if (i > 0 && nums[i] == nums[i - 1] && !used[i - 1]) continue;   // keep equal values in order
        used[i] = true; path.add(nums[i]);
        permute(nums, used, path, out);
        path.remove(path.size() - 1); used[i] = false;
    }
}
```

```python
def permute_unique(nums):
    nums = sorted(nums)
    out, path, used = [], [], [False] * len(nums)

    def go():
        if len(path) == len(nums):
            out.append(path[:])
            return
        for i in range(len(nums)):
            if used[i]:
                continue
            if i > 0 and nums[i] == nums[i - 1] and not used[i - 1]:
                continue                             # keep equal values in order
            used[i] = True
            path.append(nums[i])
            go()
            path.pop()
            used[i] = False

    go()
    return out
```

For distinct values, delete the duplicate-skip line. There are `n!` permutations, so the cost is `Θ(n · n!)`.

## Template: combinations with a target (reuse allowed)

Looping from a start index means each combination is built in one fixed order, so `[2, 3]` is never also built as `[3, 2]`. Recursing with `i` allows reuse, and `i + 1` forbids it. Sorting lets you stop the loop when one value is too large.

```java
static List<List<Integer>> combinationSum(int[] cands, int target) {
    Arrays.sort(cands);
    List<List<Integer>> out = new ArrayList<>();
    sum(cands, 0, target, new ArrayList<>(), out);
    return out;
}

static void sum(int[] c, int start, int remain, List<Integer> path, List<List<Integer>> out) {
    if (remain == 0) { out.add(new ArrayList<>(path)); return; }
    for (int i = start; i < c.length; i++) {
        if (c[i] > remain) break;                    // sorted, so the rest are too big
        path.add(c[i]);
        sum(c, i, remain - c[i], path, out);         // i, not i + 1: a value may be reused
        path.remove(path.size() - 1);
    }
}
```

```python
def combination_sum(cands, target):
    cands = sorted(cands)
    out, path = [], []

    def go(start, remain):
        if remain == 0:
            out.append(path[:])
            return
        for i in range(start, len(cands)):
            if cands[i] > remain:
                break                                # sorted, so the rest are too big
            path.append(cands[i])
            go(i, remain - cands[i])                 # i, not i + 1: a value may be reused
            path.pop()

    go(0, target)
    return out
```

For Combination Sum II (each value used once, duplicates in the input), recurse with `i + 1` and add the same `i > start` duplicate skip as above.

## Template: placement with constraints (N-Queens)

Place one queen per row, and track the columns and the two diagonals already attacked. Pruning on those sets cuts the search enormously. This version counts the solutions. To list the boards, store the column chosen in each row and build the strings at the leaf.

```java
static int nQueens(int n) {
    return place(0, n, new boolean[n], new boolean[2 * n], new boolean[2 * n]);
}

static int place(int r, int n, boolean[] cols, boolean[] d1, boolean[] d2) {
    if (r == n) return 1;                            // every row has a queen
    int count = 0;
    for (int c = 0; c < n; c++) {
        if (cols[c] || d1[r - c + n] || d2[r + c]) continue;   // attacked
        cols[c] = d1[r - c + n] = d2[r + c] = true;
        count += place(r + 1, n, cols, d1, d2);
        cols[c] = d1[r - c + n] = d2[r + c] = false;           // undo
    }
    return count;
}
```

```python
def n_queens(n):
    cols, d1, d2 = set(), set(), set()               # column, r - c, r + c
    count = 0

    def place(r):
        nonlocal count
        if r == n:
            count += 1                               # every row has a queen
            return
        for c in range(n):
            if c in cols or r - c in d1 or r + c in d2:
                continue                             # attacked
            cols.add(c); d1.add(r - c); d2.add(r + c)
            place(r + 1)
            cols.remove(c); d1.remove(r - c); d2.remove(r + c)   # undo

    place(0)
    return count
```

`n = 8` gives 92 solutions. Each row's diagonal index `r - c` ranges from `-(n-1)` to `n-1`, which is why the Java array adds `n` as an offset.

## Template: path search on a grid (Word Search)

Mark the current cell as used, explore the four neighbours, then restore it. Restoring is the backtracking step.

```java
static boolean exist(char[][] board, String word) {
    for (int i = 0; i < board.length; i++)
        for (int j = 0; j < board[0].length; j++)
            if (search(board, word, i, j, 0)) return true;
    return false;
}

static boolean search(char[][] b, String w, int i, int j, int k) {
    if (k == w.length()) return true;                // matched every letter
    if (i < 0 || j < 0 || i >= b.length || j >= b[0].length || b[i][j] != w.charAt(k)) return false;
    char ch = b[i][j];
    b[i][j] = '#';                                   // mark as used on this path
    boolean ok = search(b, w, i + 1, j, k + 1) || search(b, w, i - 1, j, k + 1)
              || search(b, w, i, j + 1, k + 1) || search(b, w, i, j - 1, k + 1);
    b[i][j] = ch;                                    // undo
    return ok;
}
```

```python
def exist(board, word):
    m, n = len(board), len(board[0])

    def search(i, j, k):
        if k == len(word):
            return True                              # matched every letter
        if i < 0 or j < 0 or i >= m or j >= n or board[i][j] != word[k]:
            return False
        ch = board[i][j]
        board[i][j] = "#"                            # mark as used on this path
        ok = (search(i + 1, j, k + 1) or search(i - 1, j, k + 1)
              or search(i, j + 1, k + 1) or search(i, j - 1, k + 1))
        board[i][j] = ch                             # undo
        return ok

    return any(search(i, j, 0) for i in range(m) for j in range(n))
```

The worst case is `O(m · n · 3^L)` for a word of length `L`, because each step after the first has at most three unvisited neighbours.

## Pruning

Pruning is what separates a pass from a timeout. Prune as early as possible:

- **Bound the sum.** Stop when the remaining target is negative, or, after sorting, break at the first value that is too large.
- **Check constraints before recursing,** not at the leaf (N-Queens checks attacks as it places).
- **Order choices to fail fast.** In Sudoku, branch on the cell with the fewest candidates.
- **Memoise** if the same partial state can be reached by different paths. That turns backtracking into DP (Word Break II, partition problems).

## Complexity

The cost is the number of nodes in the decision tree times the work per node. Subsets have `2ⁿ` leaves, permutations `n!`, and combinations a number that depends on the target. Copying each result costs another `O(n)`. Pruning improves the constants and often the practical limit, but the worst case usually stays exponential. Auxiliary space is `O(depth)` for the recursion and the path, excluding the output.

## Edge cases and pitfalls

- **Forgetting to copy** the path at a leaf. Every stored result then points at the same list, and ends up empty.
- **Forgetting to undo,** or undoing in the wrong place, so a sibling starts from a polluted state.
- **Duplicates.** Sort, then skip with `i > start` (subsets and combinations) or the `used[i - 1]` rule (permutations). Mixing the two rules gives wrong output.
- **Reuse versus no reuse.** `i` or `i + 1` in the recursive call.
- **Empty input** yields one empty subset, and no permutations of an empty list beyond the single empty one.
- **Recursion depth.** Depth equals the number of choices, which is small for the sizes backtracking can handle.
- **Using it where a count would do.** If the problem asks only for how many, a DP is exponentially faster.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 78 | [Subsets](https://leetcode.com/problems/subsets/) | Medium | The include-or-exclude tree. |
| Fundamentals | 46 | [Permutations](https://leetcode.com/problems/permutations/) | Medium | The `used` array. |
| Fundamentals | 77 | [Combinations](https://leetcode.com/problems/combinations/) | Medium | Start index for combinations. |
| Fundamentals | 17 | [Letter Combinations of a Phone Number](https://leetcode.com/problems/letter-combinations-of-a-phone-number/) | Medium | A fixed choice set per level. |
| Intermediate | 39 | [Combination Sum](https://leetcode.com/problems/combination-sum/) | Medium | Reuse allowed, pruning on the remaining target. |
| Intermediate | 40 | [Combination Sum II](https://leetcode.com/problems/combination-sum-ii/) | Medium | No reuse, duplicates in the input. |
| Intermediate | 90 | [Subsets II](https://leetcode.com/problems/subsets-ii/) | Medium | Skipping repeats at the same depth. |
| Intermediate | 47 | [Permutations II](https://leetcode.com/problems/permutations-ii/) | Medium | The `used[i - 1]` rule. |
| Intermediate | 79 | [Word Search](https://leetcode.com/problems/word-search/) | Medium | Mark and unmark on a grid. |
| Intermediate | 22 | [Generate Parentheses](https://leetcode.com/problems/generate-parentheses/) | Medium | Pruning with open and close counts. |
| Intermediate | 131 | [Palindrome Partitioning](https://leetcode.com/problems/palindrome-partitioning/) | Medium | Choose the next cut and test the piece. |
| Advanced | 51 | [N-Queens](https://leetcode.com/problems/n-queens/) | Hard | Column and diagonal sets, building boards. |
| Advanced | 37 | [Sudoku Solver](https://leetcode.com/problems/sudoku-solver/) | Hard | Constraint sets and fail-fast ordering. |
| Advanced | 212 | [Word Search II](https://leetcode.com/problems/word-search-ii/) | Hard | Backtracking guided by a [trie](/notes/leetcode-patterns/trie-and-prefix-search/). |
| Advanced | 140 | [Word Break II](https://leetcode.com/problems/word-break-ii/) | Hard | Backtracking with memoisation. |

## Key takeaways

- Choose, explore, undo. The path always equals the choices made so far.
- Copy the path when recording a result.
- Sort and skip repeats at the same depth to avoid duplicate outputs. Use a start index to avoid reordered combinations.
- Prune as early as possible, and prefer DP when you only need a count or an optimum.
