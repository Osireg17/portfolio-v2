---
title: Tree DFS and Subtree Recursion
description: "Depth, diameter, path sums, balance, BST validation and lowest common ancestor by recursion: return a value up, pass a constraint down, with an interactive trace, Java and Python."
sidebar:
  order: 12
---

Solve a tree problem by asking each subtree one question and combining the answers. The recursion visits every node once, depth first. Nearly every tree problem is one of two moves: **return** something up from the children (height, a best sum), or **pass** something down to them (a remaining sum, an allowed range).

:::note[Correctness invariant]
A recursive call's return value must describe exactly the subtree rooted at its argument. A null subtree has depth zero, and a non-null subtree has depth one plus the larger child depth. When a problem needs a different quantity from the answer (diameter, best path), keep the returned value and the global answer separate, and update the global answer from the children's returned values.
:::

## When to recognise it

- Heights, depths, balance, symmetry, sameness of two trees, inversion.
- Root-to-leaf paths and path sums, or the best path through any node.
- Validating a property over the whole tree (BST validity), or finding the lowest common ancestor.
- Counting or collecting nodes that satisfy a condition relative to their subtree.
- Any question where the answer for a node follows from the answers for its two children.

## When to use something else

- **Level-by-level questions** (level order, right-side view, minimum depth). Use a [breadth-first search](/notes/leetcode-patterns/graph-bfs-and-dfs/) with a queue.
- **A graph that may contain cycles.** Recursion needs a visited set, so use [graph DFS](/notes/leetcode-patterns/graph-bfs-and-dfs/).
- **A very deep or skewed tree** (10⁵ nodes in a line). Recursion can overflow the stack, so use an explicit stack or Morris traversal.
- **A binary search tree and a sorted-order question.** Use an in-order traversal, which visits keys in sorted order.
- **Many ancestor queries on a static tree.** Preprocess with binary lifting or Euler tour, rather than recursing each time.

## How to derive it

1. **State the question for one subtree in a sentence.** "How tall is the tree rooted here?" "What is the best downward path sum starting here?"
2. **Write the base case.** Usually `null` returns `0`, `true`, or `null`.
3. **Combine the children's answers** into the node's answer.
4. **Check whether the problem needs a global answer** that is different from the return value (diameter, maximum path). If so, update a variable as you go.
5. **Decide whether information flows down.** A BST check passes `(lo, hi)` bounds down. A path sum passes the remaining target down.
6. **Choose the traversal order.** Preorder (act, then recurse) for passing information down, postorder (recurse, then act) for combining children, in-order for BSTs.
7. **Mind the leaf definition.** A leaf has no children, so a node with one child is not a leaf.

## Worked example

A root with a leaf on the left and a two-node chain on the right has depth 3, counted in nodes. The left subtree returns 1, the right returns 2, and the root returns `1 + max(1, 2) = 3`.

## Interactive visualisation

Watch the recursion walk the tree. Each call goes down to its children, then returns an answer up to the parent. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/tree-dfs-and-subtree-recursion/walkthrough.html" title="Tree DFS walkthrough" loading="lazy" allowfullscreen style="height:860px"></iframe>

The code below assumes this node class and `import java.util.*;` in Java.

```java
static final class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}
```

```python
class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right
```

## Return up: depth

```java
static int maxDepth(TreeNode n) {
    return n == null ? 0 : 1 + Math.max(maxDepth(n.left), maxDepth(n.right));
}
```

```python
def max_depth(n):
    return 0 if n is None else 1 + max(max_depth(n.left), max_depth(n.right))
```

`O(n)` time and `O(h)` stack, where `h` is the height (`O(log n)` balanced, `O(n)` skewed).

## Return one thing, record another: diameter

The diameter is the longest path (in edges) between any two nodes. For each node, the longest path **through** it is `leftHeight + rightHeight`. Record that in a variable, but return only the height, because a parent can extend just one branch.

```java
static int best;

static int diameter(TreeNode root) { best = 0; height(root); return best; }

static int height(TreeNode n) {
    if (n == null) return 0;
    int l = height(n.left), r = height(n.right);
    best = Math.max(best, l + r);                         // the longest path through this node
    return 1 + Math.max(l, r);                            // but only one branch can continue upward
}
```

```python
def diameter(root):
    best = 0

    def height(n):
        nonlocal best
        if n is None:
            return 0
        l, r = height(n.left), height(n.right)
        best = max(best, l + r)                           # the longest path through this node
        return 1 + max(l, r)                              # but only one branch can continue upward

    height(root)
    return best
```

**Binary Tree Maximum Path Sum** has the same split. A child with a negative gain is ignored with `max(0, gain)`.

```java
static long bestPath;

static int maxPathSum(TreeNode root) { bestPath = Long.MIN_VALUE; gain(root); return (int) bestPath; }

static int gain(TreeNode n) {
    if (n == null) return 0;
    int l = Math.max(0, gain(n.left)), r = Math.max(0, gain(n.right));   // drop negative branches
    bestPath = Math.max(bestPath, (long) n.val + l + r);                 // path bending at this node
    return n.val + Math.max(l, r);                                       // extend one branch only
}
```

```python
def max_path_sum(root):
    best = float("-inf")

    def gain(n):
        nonlocal best
        if n is None:
            return 0
        l, r = max(0, gain(n.left)), max(0, gain(n.right))   # drop negative branches
        best = max(best, n.val + l + r)                      # path bending at this node
        return n.val + max(l, r)                             # extend one branch only

    gain(root)
    return best
```

## Pass down: path sums

```java
static boolean hasPathSum(TreeNode n, int sum) {
    if (n == null) return false;
    if (n.left == null && n.right == null) return n.val == sum;   // a leaf: the remainder must match
    return hasPathSum(n.left, sum - n.val) || hasPathSum(n.right, sum - n.val);
}

static void pathSum(TreeNode n, int rem, List<Integer> path, List<List<Integer>> out) {
    if (n == null) return;
    path.add(n.val);
    if (n.left == null && n.right == null && rem == n.val) out.add(new ArrayList<>(path));   // copy the path
    pathSum(n.left, rem - n.val, path, out);
    pathSum(n.right, rem - n.val, path, out);
    path.remove(path.size() - 1);                                                            // backtrack
}
```

```python
def has_path_sum(n, s):
    if n is None:
        return False
    if n.left is None and n.right is None:
        return n.val == s                                 # a leaf: the remainder must match
    return has_path_sum(n.left, s - n.val) or has_path_sum(n.right, s - n.val)


def path_sum(root, target):
    out, path = [], []

    def go(n, rem):
        if n is None:
            return
        path.append(n.val)
        if n.left is None and n.right is None and rem == n.val:
            out.append(path[:])                           # copy the path
        go(n.left, rem - n.val)
        go(n.right, rem - n.val)
        path.pop()                                        # backtrack

    go(root, target)
    return out
```

Listing paths is [backtracking](/notes/leetcode-patterns/backtracking/) on a tree: add, recurse, undo. Counting paths with a given sum that may start and end anywhere uses a [prefix-sum map](/notes/leetcode-patterns/prefix-sums-and-difference-arrays/) along the current path.

## Return a status: balanced tree

Return the height, or `-1` as a sentinel meaning "unbalanced here". This checks balance in one `O(n)` pass instead of recomputing heights at every node, which would be `O(n²)`.

```java
static boolean isBalanced(TreeNode root) { return balancedHeight(root) >= 0; }

static int balancedHeight(TreeNode n) {
    if (n == null) return 0;
    int l = balancedHeight(n.left);
    if (l < 0) return -1;                                 // already unbalanced below
    int r = balancedHeight(n.right);
    if (r < 0 || Math.abs(l - r) > 1) return -1;
    return 1 + Math.max(l, r);
}
```

```python
def is_balanced(root):
    def height(n):
        if n is None:
            return 0
        l = height(n.left)
        if l < 0:
            return -1                                     # already unbalanced below
        r = height(n.right)
        if r < 0 or abs(l - r) > 1:
            return -1
        return 1 + max(l, r)

    return height(root) >= 0
```

## Pass a constraint down: validate a BST

Checking each node against its parent only is wrong. A node must lie in the open range set by **all** its ancestors, so pass `(lo, hi)` down and tighten one bound at each step. Use `long` bounds in Java so a node equal to `Integer.MIN_VALUE` or `MAX_VALUE` is handled.

```java
static boolean isValidBST(TreeNode n, long lo, long hi) {      // call with Long.MIN_VALUE, Long.MAX_VALUE
    if (n == null) return true;
    if (n.val <= lo || n.val >= hi) return false;              // strict: duplicates are not allowed
    return isValidBST(n.left, lo, n.val) && isValidBST(n.right, n.val, hi);
}
```

```python
def is_valid_bst(root):
    def ok(n, lo, hi):
        if n is None:
            return True
        if not (lo < n.val < hi):                         # strict: duplicates are not allowed
            return False
        return ok(n.left, lo, n.val) and ok(n.right, n.val, hi)

    return ok(root, float("-inf"), float("inf"))
```

## Lowest common ancestor

If a node is `p` or `q`, return it. Otherwise ask both subtrees. If both return something, this node is where the paths split, so it is the answer. If only one does, pass that result up.

```java
static TreeNode lca(TreeNode n, TreeNode p, TreeNode q) {
    if (n == null || n == p || n == q) return n;
    TreeNode l = lca(n.left, p, q), r = lca(n.right, p, q);
    return l != null && r != null ? n : (l != null ? l : r);   // split here, or pass the one result up
}
```

```python
def lca(n, p, q):
    if n is None or n is p or n is q:
        return n
    l, r = lca(n.left, p, q), lca(n.right, p, q)
    return n if l and r else (l or r)                     # split here, or pass the one result up
```

This assumes both `p` and `q` are in the tree. For a BST, the LCA is the first node whose value lies between them, found without recursing both sides.

## Invert a tree

```java
static TreeNode invert(TreeNode n) {
    if (n == null) return null;
    TreeNode t = n.left;
    n.left = invert(n.right);                             // swap the subtrees, inverted
    n.right = invert(t);
    return n;
}
```

```python
def invert(n):
    if n is not None:
        n.left, n.right = invert(n.right), invert(n.left)
    return n
```

## Choosing the traversal order

| Order | When | Example |
|-------|------|---------|
| Preorder (act, then recurse) | Pass information down | Path sum, serialising a tree |
| Inorder (left, act, right) | A BST, sorted order | Validate a BST, kth smallest |
| Postorder (recurse, then act) | Combine the children's answers | Height, diameter, balance, LCA |

## Complexity

Every node is visited once, so time is `O(n)`. Stack space is `O(h)`: `O(log n)` for a balanced tree and `O(n)` for a path-shaped tree. Listing all root-to-leaf paths also costs `O(n · h)` in the worst case to copy them.

## Edge cases and pitfalls

- **Null tree and a single node.** Define the base case for null explicitly.
- **Leaf versus null child.** A node with one child is not a leaf, and path-to-leaf problems must not stop there.
- **Diameter in edges or nodes.** Check which unit the problem uses.
- **Local BST check.** Comparing only with the parent misses violations by ancestors, so pass bounds down.
- **Integer bounds.** `Integer.MIN_VALUE` as a sentinel breaks when a node has that value. Use `long` or null bounds.
- **Negative values** in path sums: do not prune when the running sum exceeds the target.
- **Copy the path** before storing it, and undo the addition afterwards.
- **Deep recursion.** Use an explicit stack for trees with 10⁵ nodes in a chain.
- **Mutating while traversing,** such as inverting in place, changes what later calls see. Return values rather than rely on shared state where you can.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 104 | [Maximum Depth of Binary Tree](https://leetcode.com/problems/maximum-depth-of-binary-tree/) | Easy | The basic return-up recursion. |
| Fundamentals | 100 | [Same Tree](https://leetcode.com/problems/same-tree/) | Easy | Two trees in lockstep. |
| Fundamentals | 226 | [Invert Binary Tree](https://leetcode.com/problems/invert-binary-tree/) | Easy | Swapping subtrees. |
| Fundamentals | 112 | [Path Sum](https://leetcode.com/problems/path-sum/) | Easy | Pass the remainder down, check at a leaf. |
| Fundamentals | 110 | [Balanced Binary Tree](https://leetcode.com/problems/balanced-binary-tree/) | Easy | A height with a sentinel for failure. |
| Intermediate | 543 | [Diameter of Binary Tree](https://leetcode.com/problems/diameter-of-binary-tree/) | Easy | A global answer separate from the return value. |
| Intermediate | 98 | [Validate Binary Search Tree](https://leetcode.com/problems/validate-binary-search-tree/) | Medium | Bounds passed down. |
| Intermediate | 236 | [Lowest Common Ancestor of a Binary Tree](https://leetcode.com/problems/lowest-common-ancestor-of-a-binary-tree/) | Medium | Combine two subtree results. |
| Intermediate | 113 | [Path Sum II](https://leetcode.com/problems/path-sum-ii/) | Medium | Collect paths with backtracking. |
| Intermediate | 572 | [Subtree of Another Tree](https://leetcode.com/problems/subtree-of-another-tree/) | Easy | Same-tree check at every node. |
| Intermediate | 230 | [Kth Smallest Element in a BST](https://leetcode.com/problems/kth-smallest-element-in-a-bst/) | Medium | In-order traversal. |
| Advanced | 124 | [Binary Tree Maximum Path Sum](https://leetcode.com/problems/binary-tree-maximum-path-sum/) | Hard | Gain versus the best bending path. |
| Advanced | 437 | [Path Sum III](https://leetcode.com/problems/path-sum-iii/) | Medium | A prefix-sum map along the path. |
| Advanced | 297 | [Serialize and Deserialize Binary Tree](https://leetcode.com/problems/serialize-and-deserialize-binary-tree/) | Hard | Preorder with null markers. |
| Advanced | 105 | [Construct Binary Tree from Preorder and Inorder Traversal](https://leetcode.com/problems/construct-binary-tree-from-preorder-and-inorder-traversal/) | Medium | Split the inorder array around the root. |

## Key takeaways

- Ask each subtree one question and combine the answers, with a null base case.
- Return a value up for heights and sums, and pass a constraint down for BST bounds and remaining targets.
- When the answer is not the return value (diameter, best path), keep a separate variable updated from the children.
- Validate a BST with ancestor bounds, not parent comparison.
