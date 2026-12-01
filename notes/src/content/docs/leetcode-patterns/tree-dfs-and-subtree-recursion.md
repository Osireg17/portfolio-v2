---
title: Tree DFS and Subtree Recursion
description: Root-to-leaf paths, heights, subtree aggregation and BST checks by recursion, with an interactive trace and Java and Python.
sidebar:
  order: 12
---

Solve a tree problem by asking each subtree one question and combining the answers. The recursion visits every node once, depth first.

## Revision

| Recall | Check |
|--------|-------|
| Recognise | Each subtree can return a summary to its parent |
| Avoid when | The task is a shortest path in an unweighted graph, or a deep skewed tree risks stack overflow. |
| Template | Choose the return meaning and base case before recursing. |
| Cost | O(n) / O(h) stack |
| Pitfall | Keep depth-in-nodes and height-in-edges consistent. |

## Learning

:::note[Correctness invariant]
A recursive call's return value must describe exactly the subtree rooted at its argument. A null subtree has depth zero, and a non-null subtree has depth one plus the larger child depth.
:::

## When to recognise it

- Root-to-leaf paths and path sums.
- Heights, depths and diameters.
- Subtree aggregation, and BST validity checks.

### Why the algorithm follows

Define exactly what one call returns. For depth, null returns 0; a node returns 1 plus the maximum child depth. The parent needs only those child summaries.

## Worked example

A root with a leaf on the left and a two-node chain on the right has depth 3, counted in nodes. The left subtree returns 1, the right returns 2, and the root returns `1 + max(1, 2) = 3`.

## Interactive visualisation

Watch a recursive traversal use the call stack. Preorder mode visits each node before its children and numbers them. Depth mode returns a value from every call, so the answer is built from the bottom up. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the tree.

<iframe class="viz" src="/notes/viz/tree-dfs-and-subtree-recursion/walkthrough.html" title="Tree DFS walkthrough" loading="lazy" allowfullscreen style="height:860px"></iframe>

## Java implementation

```java
public static final class Node {
    int value;
    Node left, right;
    Node(int value) { this.value = value; }
}

public static int maxDepth(Node root) {
    if (root == null) return 0;
    return 1 + Math.max(maxDepth(root.left), maxDepth(root.right));
}
```

### Python equivalent

```python
class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

def max_depth(root):
    if root is None:
        return 0
    return 1 + max(max_depth(root.left), max_depth(root.right))
```

## Complexity

O(n) time and O(h) call stack, where h is the tree height in nodes.

## Edge cases and pitfalls

- Empty and skewed trees.
- Distinguish height in edges from depth in nodes.
- Deep recursion can overflow the stack on very deep inputs.

## LeetCode connections

These stages describe a learning progression, not LeetCode’s official difficulty.

### Fundamentals

- Maximum Depth of Binary Tree (104)
- Path Sum (112)

### Intermediate

- Diameter of Binary Tree (543)
- Validate Binary Search Tree (98)

### Advanced

- Binary Tree Maximum Path Sum (124)
