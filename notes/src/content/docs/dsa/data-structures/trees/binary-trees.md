---
title: Binary Trees
description: "Nodes with a left and a right child: terminology, height, the four traversals (preorder, inorder, postorder, level order), recursive and iterative code, and an array layout, with a step-through of each walk."
sidebar:
  order: 1
---

A **binary tree** is either empty or a **root** node with two binary trees hanging off it, the **left subtree** and the **right subtree**. The order matters: a tree with only a left child is a different tree from one with only a right child (Skiena, p. 81). Every other tree structure in this section, from binary search trees to B-trees, is a binary tree with extra rules.

:::note[The invariant]
Every node has at most two children, each reached by one pointer, and every node except the root has exactly one parent. So there is exactly one path from the root to any node, and a **traversal** is just a rule for the order in which to visit the root and the two subtrees. Visiting the whole tree always costs `Θ(n)`, because each node is entered once.
:::

## At a glance

| Operation | Time | Space | Notes |
|-----------|------|-------|-------|
| Preorder, inorder, postorder (recursive) | `Θ(n)` | `O(h)` call stack | `h` is the height, from `⌊lg n⌋` up to `n − 1` |
| Level order (queue) | `Θ(n)` | `O(w)` queue | `w` is the widest level, up to about `n / 2` |
| Height, size, count leaves | `Θ(n)` | `O(h)` | A postorder computation: answer from the children first |
| Access a node by position | `O(h)` | `O(1)` | Follow pointers from the root. There is no index |
| Insert, delete, search by value | `O(n)` here | | A plain binary tree has no order, so use a [binary search tree](/notes/dsa/data-structures/trees/binary-search-trees/) |

A walk of an `n`-node tree is `Θ(n)` because the recursion calls itself exactly twice per node, once per child. CLRS proves it by substitution for an inorder walk (Theorem 12.1, pp. 314 to 315).

## Terms you will see

- **Root, parent, child, sibling, leaf.** The root has no parent. A leaf has no children. Two children of the same parent are siblings.
- **Depth** of a node is the number of edges from the root to it. The root has depth 0.
- **Height** of a node is the number of edges on the longest downward path to a leaf. The height of the tree is the height of its root. This page uses `−1` for the empty tree, so a single node has height 0. Some books count nodes instead and get a result one larger, so check which convention a problem uses.
- **Full** means every node has 0 or 2 children. **Complete** means every level is full except possibly the last, which fills from the left. **Perfect** means all leaves are on one level.
- A binary tree with `n` nodes has `n − 1` edges and `n + 1` empty child links, since every node except the root is some node's child and each node has two child slots.
- The **number of distinct shapes** with `n` nodes is the Catalan number `C(2n, n) / (n + 1)`: 1, 1, 2, 5, 14, 42, ... for `n = 0, 1, 2, ...`. The five shapes for `n = 3` are drawn in Skiena's Figure 3.3 (p. 81).

## Representation

The usual representation is a node object with a key and two references, the same shape as a [singly linked list](/notes/dsa/data-structures/linked-lists/singly-linked-list/) node with a second pointer. CLRS adds a parent pointer when an algorithm needs to walk upward (p. 313); the code on this page does not need one.

A **complete** tree can live in an array with no pointers at all. Put the root at index 0, and the children of index `i` at `2i + 1` and `2i + 2`, so the parent of `i` is `(i − 1) / 2` rounded down. That layout wastes no space for a complete tree and is how a binary heap is stored. For a sparse tree it wastes a slot for every missing node, so pointers win.

## The four traversals

Take the tree with root 5, children 3 and 8, and grandchildren 2, 4, 7, 9. The only difference between the three depth-first walks is **where the line that records the node sits** relative to the two recursive calls.

| Walk | Order of work | Output for the tree above | Typical use |
|------|---------------|---------------------------|-------------|
| Preorder | node, left, right | 5 3 2 4 8 7 9 | Copy a tree, serialise it, print a directory listing |
| Inorder | left, node, right | 2 3 4 5 7 8 9 | Sorted order on a search tree |
| Postorder | left, right, node | 2 4 3 7 9 8 5 | Delete a tree, compute heights and sizes, evaluate an expression tree |
| Level order | one level at a time | 5 3 8 2 4 7 9 | Shortest path in edges, per-level answers |

CLRS defines the inorder walk and notes that preorder and postorder differ only in where the root is printed (p. 314). La Rocca makes the same point with a three-node tree: preorder gives B A C, postorder gives A C B and inorder gives A B C (Grokking Data Structures, p. 197).

Step through all four. Each tab runs the real code on the tree you give it. Type your own tree in level order with `-` for a missing child (the same format LeetCode uses), or pick an example.

<iframe class="viz" src="/notes/viz/binary-tree-traversals/walkthrough.html" title="Binary tree traversals" loading="lazy" allowfullscreen style="height:820px"></iframe>

## A complete Java implementation

The code assumes `import java.util.*;`. Compiled with `javac --release 17` and compared with an independent reference on 3,000 random trees, including empty and single-node trees and chains.

```java
public class BinaryTree {
    static final class Node {
        final int key;
        Node left, right;
        Node(int key) { this.key = key; }
    }

    static void preorder(Node x, List<Integer> out) {
        if (x == null) return;
        out.add(x.key);                       // root first
        preorder(x.left, out);
        preorder(x.right, out);
    }

    static void inorder(Node x, List<Integer> out) {
        if (x == null) return;
        inorder(x.left, out);
        out.add(x.key);                       // root between the subtrees
        inorder(x.right, out);
    }

    static void postorder(Node x, List<Integer> out) {
        if (x == null) return;
        postorder(x.left, out);
        postorder(x.right, out);
        out.add(x.key);                       // root last
    }

    static List<Integer> levelOrder(Node root) {
        List<Integer> out = new ArrayList<>();
        if (root == null) return out;
        Deque<Node> queue = new ArrayDeque<>();
        queue.add(root);
        while (!queue.isEmpty()) {
            Node x = queue.remove();          // oldest node first
            out.add(x.key);
            if (x.left != null) queue.add(x.left);
            if (x.right != null) queue.add(x.right);
        }
        return out;
    }

    static List<Integer> inorderIterative(Node root) {
        List<Integer> out = new ArrayList<>();
        Deque<Node> stack = new ArrayDeque<>();
        Node x = root;
        while (x != null || !stack.isEmpty()) {
            while (x != null) {               // go as far left as possible
                stack.push(x);
                x = x.left;
            }
            x = stack.pop();                  // the leftmost unvisited node
            out.add(x.key);
            x = x.right;                      // then its right subtree
        }
        return out;
    }

    static int height(Node x) { return x == null ? -1 : 1 + Math.max(height(x.left), height(x.right)); }
    static int size(Node x) { return x == null ? 0 : 1 + size(x.left) + size(x.right); }
}
```

```python
from collections import deque

class Node:
    def __init__(self, key):
        self.key = key
        self.left = None
        self.right = None

def preorder(x, out):
    if x is None:
        return
    out.append(x.key)                         # root first
    preorder(x.left, out)
    preorder(x.right, out)

def inorder(x, out):
    if x is None:
        return
    inorder(x.left, out)
    out.append(x.key)                         # root between the subtrees
    inorder(x.right, out)

def postorder(x, out):
    if x is None:
        return
    postorder(x.left, out)
    postorder(x.right, out)
    out.append(x.key)                         # root last

def level_order(root):
    out = []
    if root is None:
        return out
    queue = deque([root])
    while queue:
        x = queue.popleft()                   # oldest node first
        out.append(x.key)
        if x.left:
            queue.append(x.left)
        if x.right:
            queue.append(x.right)
    return out

def inorder_iterative(root):
    out, stack, x = [], [], root
    while x is not None or stack:
        while x is not None:                  # go as far left as possible
            stack.append(x)
            x = x.left
        x = stack.pop()                       # the leftmost unvisited node
        out.append(x.key)
        x = x.right                           # then its right subtree
    return out

def height(x):
    return -1 if x is None else 1 + max(height(x.left), height(x.right))

def size(x):
    return 0 if x is None else 1 + size(x.left) + size(x.right)
```

The Python is a line-for-line translation, checked against the same 3,000 trees.

### Why the iterative version works

The recursive inorder walk keeps its place in the call stack. The iterative one keeps the same information in an explicit stack: it holds the nodes whose **left subtree is being walked but which have not been visited yet**. Going left pushes. When there is nothing further left, the top of the stack is the next node in order, so pop and visit it, then do the same for its right subtree. Each node is pushed once and popped once, so the cost is still `Θ(n)`, and the stack never holds more than `h + 1` nodes. CLRS leaves this as an exercise, with the stack as the easy answer and a stackless variant as the harder one (Exercise 12.1-3, p. 315).

## Cost and space

Time is `Θ(n)` for every traversal. Space is what differs.

- **Depth-first, recursive:** the call stack is as deep as the tree is tall, `O(h)`. A balanced tree has `h = O(log n)`, but a chain has `h = n − 1`.
- **Level order:** the queue holds at most about two adjacent levels, so `O(w)` for the widest level `w`. For a perfect tree `w` is about `n / 2`, so a breadth-first walk can use more memory than a depth-first one even though both are linear in time.

That trade-off is why you pick depth-first for a deep narrow tree and breadth-first for a wide shallow one.

## Edge cases and pitfalls

- **Empty tree.** Every recursive function above handles `null` at the top, because the base case is the null check. `levelOrder` guards it explicitly, and the walkthrough code omits the guard to stay short.
- **Deep chains overflow the stack.** On a one-sided chain, the recursive Java above ran fine at 20,000 nodes and overflowed the default stack at 50,000 (measured on one machine, so treat it as a rough figure), and Python's default recursion limit is 1,000. For a skewed tree of that size, use the iterative version or an explicit stack.
- **Height conventions.** Empty tree `−1` versus `0` changes every answer by one. State the convention in an interview.
- **Mutating during a walk.** Deleting a node from the tree you are traversing breaks the walk. Collect first, then change.
- **Duplicates and identity.** A plain binary tree places no condition on keys, so duplicates are fine. The walkthrough requires distinct keys only so it can label each node.
- **Building from two traversals.** One traversal alone does not determine a tree, but preorder plus inorder (or postorder plus inorder) does, provided keys are distinct.

## Comparison

| | Binary tree | [Linked list](/notes/dsa/data-structures/linked-lists/singly-linked-list/) | [Array](/notes/dsa/data-structures/arrays-and-strings/arrays/) |
|--|-------------|-------------|-------|
| Shape | Hierarchy, two children | One chain | One block |
| Visit everything | `Θ(n)` | `Θ(n)` | `Θ(n)` |
| Find by value, no order | `O(n)` | `O(n)` | `O(n)` |
| Natural for | Hierarchies, recursion, parse trees, indexes | Sequences with cheap splicing | Random access |

On its own a binary tree does not search faster than a list. It becomes useful when a rule fixes where each key lives, which is what the next pages add.

## Interview use

| Problem | LeetCode | Idea |
|---------|----------|------|
| Binary Tree Inorder Traversal | 94 | The recursive version is three lines. Interviewers often ask for the iterative one |
| Binary Tree Preorder Traversal | 144 | Iteratively: push the right child first so the left comes off the stack first |
| Binary Tree Postorder Traversal | 145 | Recursive, or two stacks, or a reversed "node, right, left" walk |
| Binary Tree Level Order Traversal | 102 | Queue, and process one level at a time by counting the queue size |
| Maximum Depth of Binary Tree | 104 | Height in nodes, a postorder calculation |
| Invert Binary Tree | 226 | Swap the children at every node |

For the problems that build on these walks (diameter, path sums, lowest common ancestor), see [Tree DFS and Subtree Recursion](/notes/leetcode-patterns/tree-dfs-and-subtree-recursion/).

The sentence to say: "Depth-first with recursion, which costs `O(h)` stack, or breadth-first with a queue, which costs `O(width)`. I will choose by the shape of the tree."

## Key takeaways

- A binary tree is a node with at most two ordered children. A walk visits every node once, so it costs `Θ(n)` time.
- Preorder, inorder and postorder differ only in where the node is recorded relative to the two recursive calls. Level order replaces recursion with a queue.
- Recursion costs `O(h)` stack, which is `O(log n)` for a balanced tree and `O(n)` for a chain.
- An `n`-node tree has `n + 1` empty child links, and a complete tree fits in an array with children at `2i + 1` and `2i + 2`.
- The iterative inorder walk is an explicit stack of "ancestors waiting for their turn".

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Section 12.1: linked representation with `left`, `right` and `p`, the inorder walk, and Theorem 12.1 (pp. 312 to 315). Exercises 12.1-3 and 12.1-4 (p. 315) cover the iterative and the preorder and postorder walks.
- Skiena, *The Algorithm Design Manual* (2nd ed.), Section 3.4: the recursive definition of a rooted binary tree and the five shapes on three nodes (p. 81).
- La Rocca, *Grokking Data Structures*, Chapter 11: preorder, inorder and postorder compared on a three-node tree (p. 197).
