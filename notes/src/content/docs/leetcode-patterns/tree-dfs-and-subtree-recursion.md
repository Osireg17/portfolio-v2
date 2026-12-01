---
title: Tree DFS and Subtree Recursion
description: Root-to-leaf paths, heights, subtree aggregation and BST checks by recursion, with an interactive trace and Java.
sidebar:
  order: 12
---

Solve a tree problem by asking each subtree one question and combining the answers. The recursion visits every node once, depth first.

:::note[Correctness invariant]
A recursive call's return value must describe exactly the subtree rooted at its argument. A null subtree has depth zero, and a non-null subtree has depth one plus the larger child depth.
:::

## When to recognise it

- Root-to-leaf paths and path sums.
- Heights, depths and diameters.
- Subtree aggregation, and BST validity checks.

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

## Complexity

O(n) time and O(h) call stack, where h is the tree height in nodes.

## Edge cases and pitfalls

- Empty and skewed trees.
- Distinguish height in edges from depth in nodes.
- Deep recursion can overflow the stack on very deep inputs.

## LeetCode connections

- Maximum Depth of Binary Tree (104)
- Diameter of Binary Tree (543)
- Path Sum (112)
- Validate Binary Search Tree (98)
