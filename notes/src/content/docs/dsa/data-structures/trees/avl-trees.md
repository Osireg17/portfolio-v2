---
title: AVL Trees
description: "A binary search tree that keeps every node's two subtrees within one level of each other, using rotations. The four imbalance cases, the Fibonacci height bound, O(log n) insert and delete, and a tested Java and Python tree with a step-through of insertion."
sidebar:
  order: 3
---

An **AVL tree** is a [binary search tree](/notes/dsa/data-structures/trees/binary-search-trees/) that repairs itself. After every insert or delete it checks the nodes along the path it just touched and, wherever one subtree has become two levels taller than the other, it restructures with a **rotation**. That keeps the height within a constant of `lg n` for any insertion order, which is exactly what a plain BST cannot promise. It was the first self-balancing search tree, introduced by Adelson-Velskii and Landis in 1962 (CLRS, chapter notes, p. 358).

:::note[The invariant]
For every node, the heights of its left and right subtrees differ by at most 1 (CLRS Problem 13-3, p. 357). The **balance factor** of a node is `height(right) − height(left)`, so the rule says every balance factor is −1, 0 or +1. Each node stores its own height so the factor can be computed in `O(1)`. A rotation changes a few pointers, never reorders the keys, and costs `O(1)`.
:::

## At a glance

| Operation | Time | Notes |
|-----------|------|-------|
| `contains(k)` | `O(log n)` | Plain BST search. The height is at most about `1.44 lg n` |
| `insert(k)` | `O(log n)` | At most one rebalancing, a single or a double rotation |
| `delete(k)` | `O(log n)` | May rebalance at every level on the way up, up to `O(log n)` rotations |
| `min`, `max`, `successor`, sorted walk | same as a BST | Rotations never change the order |
| Space | `Θ(n)` | One extra `int` per node for the height |

CLRS asks for exactly this in Problem 13-3: prove an AVL tree has height `O(lg n)`, give a `BALANCE` procedure using rotations, and show `AVL-INSERT` takes `O(lg n)` time and performs `O(lg n)` rotations (p. 357 to 358). The sharper claim that an insert needs at most **one** rebalancing is standard, and the measurements below confirm it.

## Why the height stays logarithmic

Ask the opposite question: what is the **fewest** nodes an AVL tree of height `h` can have? Make the root's taller subtree as sparse as possible (height `h − 1`) and the other as sparse as possible while still being within one (height `h − 2`). Writing `N(h)` for the minimum:

```
N(h) = N(h − 1) + N(h − 2) + 1,   with N(0) = 1 and N(1) = 2
```

This is the Fibonacci recurrence plus one, which is why CLRS's hint for Problem 13-3 says to show that an AVL tree of height `h` has at least `F_h` nodes (p. 357). With `F(1) = F(2) = 1`, the solution is `N(h) = F(h + 3) − 1`. The values, checked by enumerating every AVL shape with up to 400 nodes:

| Height `h` | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|-----------|---|---|---|---|---|---|---|---|---|---|
| Fewest nodes `N(h)` | 1 | 2 | 4 | 7 | 12 | 20 | 33 | 54 | 88 | 143 |

Since `F(k) ≥ φ^(k−2)` for the golden ratio `φ ≈ 1.618`, we get `n + 1 ≥ F(h + 3) ≥ φ^(h+1)`, so

```
h ≤ log_φ(n + 1) − 1 ≈ 1.44 · lg(n + 1) − 1
```

An AVL tree is therefore never more than about 44 percent taller than a perfectly balanced one. (The enumeration confirmed this bound for every `n` up to 400. For `n = 100` the tallest possible AVL tree has height 8, against 6 for a perfect tree.)

## Rotations

A rotation swaps a node with its child while keeping the inorder sequence (CLRS Section 13.2, pp. 335 to 337). Take `y` with left child `x`, where `A`, `B` and `C` stand for whole subtrees:

```
      y                 x
     / \               / \
    x   C    ──▶      A   y        rotateRight(y)
   / \                   / \
  A   B                 B   C
```

Before: `A < x < B < y < C`. After: the same. Only three pointers change: `y.left` becomes `B`, `x.right` becomes `y`, and the parent of `y` now points to `x`. `B` is the only subtree that changes sides. `rotateLeft` is the mirror image. Both are `O(1)`, and the heights of `y` and then `x` must be recomputed, in that order, because `y` is now the lower one.

## The four imbalance cases

When a node `z` has a balance factor of ±2, look at the **taller child** `c` and at which way `c` leans. The first word below is the side of `z` that is heavy, the second is the side of `c` that is heavy.

| Case | Where | Fix |
|------|-------|-----|
| **Left-left** | `z` left-heavy, `c = z.left` leans left or is level | `rotateRight(z)` |
| **Left-right** | `z` left-heavy, `c` leans right | `rotateLeft(c)` first, then `rotateRight(z)` |
| **Right-right** | `z` right-heavy, `c = z.right` leans right or is level | `rotateLeft(z)` |
| **Right-left** | `z` right-heavy, `c` leans left | `rotateRight(c)` first, then `rotateLeft(z)` |

The "or is level" case never happens after an insert, but it does after a delete, and the single rotation is still correct there. The reason for the double rotation: if `c` leans the opposite way, a single rotation just moves the extra height from one side to the other and the tree is still out of balance. Rotating `c` first straightens the zig-zag into a line, and then one more rotation finishes the job.

## How insertion works

1. Insert exactly as in a plain BST.
2. On the way **back up** the recursion, at every ancestor, recompute its height and its balance factor.
3. At the first ancestor whose factor is ±2, apply one of the four fixes. Afterwards that subtree has the height it had **before** the insert, so no ancestor above it changed height and none of them needs attention.

Step 3 is why insertion needs at most one rebalancing. In 20,000 random inserts measured below, no insert needed more than one.

Step through it. Each preset triggers a different case. Notice that the balance factors printed beside the nodes are all within ±1 again after the rotation. **Sorted keys stay balanced** shows the case that ruins a plain BST.

<iframe class="viz" src="/notes/viz/avl-tree/walkthrough.html" title="AVL tree insertion" loading="lazy" allowfullscreen style="height:900px"></iframe>

## How deletion differs

Delete as in a plain BST (replace a node with two children by its successor), then run the same rebalance on the way back up. The difference is that removing something from the taller side can shrink that subtree, which may unbalance its parent, and so on up to the root. A single delete can therefore trigger a rotation at **every** level, up to `O(log n)` of them. Averages are small though. Over 15,000 random deletes from a 20,000-key tree the worst single delete needed 4 rebalancings and the average was 0.27 per delete.

## A complete Java implementation

Insertion and deletion share one `rebalance`. The class stores distinct `int` keys. It compiled with `javac --release 17` and was compared with `java.util.TreeSet` over 1,503 sequences of random inserts, deletes and lookups, including 300 keys inserted in ascending order, in descending order, and half of 200 keys deleted. After **every** operation the test checked the BST order, that every balance factor is in `[-1, 1]`, and that every stored height equals the true height. It also checked the size and the inorder list.

```java
import java.util.*;

public class AvlTree {
    private static final class Node {
        int key, height;                            // height of a leaf is 0, of null is -1
        Node left, right;
        Node(int key) { this.key = key; }
    }

    private Node root;
    private int size;

    public int size() { return size; }

    private static int height(Node x) { return x == null ? -1 : x.height; }
    private static void update(Node x) { x.height = 1 + Math.max(height(x.left), height(x.right)); }
    private static int balance(Node x) { return height(x.right) - height(x.left); }   // positive: right-heavy

    private static Node rotateRight(Node y) {       //      y            x
        Node x = y.left;                            //     / \          / \
        y.left = x.right;                           //    x   C   =>   A   y
        x.right = y;                                //   / \              / \
        update(y);                                  //  A   B            B   C
        update(x);                                  // (update the lower node first)
        return x;                                   // x is the new root of this subtree
    }

    private static Node rotateLeft(Node x) {        // the mirror image
        Node y = x.right;
        x.right = y.left;
        y.left = x;
        update(x);
        update(y);
        return y;
    }

    private static Node rebalance(Node x) {         // x's children are AVL trees, x itself may be off by two
        update(x);
        int b = balance(x);
        if (b < -1) {                               // left-heavy
            if (balance(x.left) > 0) x.left = rotateLeft(x.left);   // left-right case: straighten first
            return rotateRight(x);
        }
        if (b > 1) {                                // right-heavy
            if (balance(x.right) < 0) x.right = rotateRight(x.right);   // right-left case
            return rotateLeft(x);
        }
        return x;
    }

    public boolean insert(int k) {
        int before = size;
        root = insert(root, k);
        return size > before;
    }

    private Node insert(Node x, int k) {
        if (x == null) { size++; return new Node(k); }
        if (k < x.key) x.left = insert(x.left, k);
        else if (k > x.key) x.right = insert(x.right, k);
        else return x;                              // already present
        return rebalance(x);                        // on the way back up, fix this node
    }

    public boolean delete(int k) {
        int before = size;
        root = delete(root, k);
        return size < before;
    }

    private Node delete(Node x, int k) {
        if (x == null) return null;
        if (k < x.key) x.left = delete(x.left, k);
        else if (k > x.key) x.right = delete(x.right, k);
        else {
            if (x.left == null) { size--; return x.right; }
            if (x.right == null) { size--; return x.left; }
            Node s = x.right;                       // two children: copy the successor up,
            while (s.left != null) s = s.left;
            x.key = s.key;
            x.right = delete(x.right, s.key);       // then delete it from the right subtree
        }
        return rebalance(x);
    }

    public boolean contains(int k) {
        Node x = root;
        while (x != null && k != x.key) x = k < x.key ? x.left : x.right;
        return x != null;
    }

    public int height() { return height(root); }
}
```

(Add `import java.util.*;` for `List` if you extend it.)

## The same in Python

The Python is a direct translation. It produced the **same trees** as the Java, node for node, on all 1,503 sequences (the outputs were byte-identical), and passed the same invariant checks.

```python
class AvlTree:
    class _Node:
        __slots__ = ("key", "height", "left", "right")

        def __init__(self, key):
            self.key = key
            self.height = 0                         # height of a leaf is 0, of None is -1
            self.left = None
            self.right = None

    def __init__(self):
        self._root = None
        self._size = 0

    def __len__(self):
        return self._size

    @staticmethod
    def _h(x):
        return -1 if x is None else x.height

    @staticmethod
    def _update(x):
        x.height = 1 + max(AvlTree._h(x.left), AvlTree._h(x.right))

    @staticmethod
    def _balance(x):                                # positive: right-heavy
        return AvlTree._h(x.right) - AvlTree._h(x.left)

    @staticmethod
    def _rotate_right(y):                           #      y            x
        x = y.left                                  #     / \          / \
        y.left = x.right                            #    x   C   =>   A   y
        x.right = y                                 #   / \              / \
        AvlTree._update(y)                          #  A   B            B   C
        AvlTree._update(x)                          # (update the lower node first)
        return x                                    # x is the new root of this subtree

    @staticmethod
    def _rotate_left(x):                            # the mirror image
        y = x.right
        x.right = y.left
        y.left = x
        AvlTree._update(x)
        AvlTree._update(y)
        return y

    @staticmethod
    def _rebalance(x):                              # x's children are AVL trees, x itself may be off by two
        AvlTree._update(x)
        b = AvlTree._balance(x)
        if b < -1:                                  # left-heavy
            if AvlTree._balance(x.left) > 0:        # left-right case: straighten first
                x.left = AvlTree._rotate_left(x.left)
            return AvlTree._rotate_right(x)
        if b > 1:                                   # right-heavy
            if AvlTree._balance(x.right) < 0:       # right-left case
                x.right = AvlTree._rotate_right(x.right)
            return AvlTree._rotate_left(x)
        return x

    def insert(self, k):
        before = self._size
        self._root = self._insert(self._root, k)
        return self._size > before

    def _insert(self, x, k):
        if x is None:
            self._size += 1
            return AvlTree._Node(k)
        if k < x.key:
            x.left = self._insert(x.left, k)
        elif k > x.key:
            x.right = self._insert(x.right, k)
        else:
            return x                                # already present
        return AvlTree._rebalance(x)                # on the way back up, fix this node

    def delete(self, k):
        before = self._size
        self._root = self._delete(self._root, k)
        return self._size < before

    def _delete(self, x, k):
        if x is None:
            return None
        if k < x.key:
            x.left = self._delete(x.left, k)
        elif k > x.key:
            x.right = self._delete(x.right, k)
        else:
            if x.left is None:
                self._size -= 1
                return x.right
            if x.right is None:
                self._size -= 1
                return x.left
            s = x.right                             # two children: copy the successor up,
            while s.left is not None:
                s = s.left
            x.key = s.key
            x.right = self._delete(x.right, s.key)  # then delete it from the right subtree
        return AvlTree._rebalance(x)

    def contains(self, k):
        x = self._root
        while x is not None and k != x.key:
            x = x.left if k < x.key else x.right
        return x is not None

    def height(self):
        return AvlTree._h(self._root)
```

## Measured heights

| Keys inserted | AVL height | Best possible `⌊lg n⌋` |
|---------------|------------|------------------------|
| 100,000 in ascending order | 16 | 16 |
| 100,000 random | 19 | 16 |

The same ascending input would give a plain BST of height 99,999. Random input is a little taller than the best possible but well inside the `1.44 lg n` bound.

## Edge cases and pitfalls

- **Update order after a rotation.** The node that moved **down** must be updated first, then the one that moved up. Reversing them reads a stale height.
- **Forgetting to update heights on the path.** `rebalance` must call `update` even when no rotation happens, or the stored heights go stale and later balance factors are wrong.
- **Level child after a delete.** When the heavy child has balance factor 0, a single rotation is right and a double rotation is wrong. The condition `balance(x.left) > 0` (strictly) handles it.
- **The double rotation's first step is on the child**, not on `z`. It is the most common slip.
- **Heights of null.** Use −1 so a leaf has height 0 and the factor formula needs no special cases. If you use 0 for null, shift every height by one consistently.
- **Parent pointers.** The recursive form here needs none, because each call returns the new root of its subtree and the caller relinks it. An iterative version must keep a stack of ancestors.
- **Duplicates.** This class rejects them. Equal keys on one side break neither balancing nor correctness, but decide a policy.

## Comparison

| | AVL | [Red-black](/notes/dsa/data-structures/trees/red-black-trees/) | Plain BST |
|--|-----|-----------|-----------|
| Height bound | `≈ 1.44 lg n` | `2 lg(n + 1)` (CLRS Lemma 13.1, p. 334) | `n − 1` |
| Lookup | Fastest (shallowest) | Slightly deeper | Unbounded |
| Rotations per insert | At most 1 | At most 2 | 0 |
| Rotations per delete | Up to `O(log n)` | At most 3 | 0 |
| Per-node overhead | An integer height (or two balance bits) | One colour bit | None |

AVL trees are stricter, so they are shorter and faster for read-heavy workloads. Red-black trees do less restructuring per update, which is why they are the usual choice in libraries (Java's `TreeMap`). Neither is a clear winner, and both are `O(log n)` for every operation.

## Interview use

You are rarely asked to write a full AVL tree, but you are often asked about the idea.

| Problem | LeetCode | Idea |
|---------|----------|------|
| Balanced Binary Tree | 110 | Check the AVL condition at every node: a postorder height computation that returns early on a violation |
| Convert Sorted Array to Binary Search Tree | 108 | Pick the middle element as the root, so the result is height-balanced |
| Convert Sorted List to Binary Search Tree | 109 | The same with a linked list: find the middle with slow and fast pointers, or build bottom-up while walking the list |
| Balance a Binary Search Tree | 1382 | Inorder walk to a sorted list, then rebuild from the middle |

For the height-balance recursion pattern, see [Tree DFS and Subtree Recursion](/notes/leetcode-patterns/tree-dfs-and-subtree-recursion/).

The sentence to say: "An AVL tree keeps each node's subtrees within one level of each other. After an insert I walk back up, and the first node that is off by two gets a single or double rotation, which restores the height, so an insert rebalances at most once."

## Key takeaways

- The AVL invariant is that every node's subtrees differ in height by at most 1. Each node stores its height.
- A rotation is `O(1)`, preserves the inorder order, and moves one subtree to the other side.
- There are four cases: left-left and right-right need one rotation, left-right and right-left need two.
- The sparsest AVL tree of height `h` has `F(h + 3) − 1` nodes, so `h ≤ log_φ(n + 1) − 1 ≈ 1.44 lg n`.
- Insert rebalances at most once. Delete may rebalance at every level on the way up.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Problem 13-3, "AVL trees" (pp. 357 to 358, including the Fibonacci hint, the `BALANCE` procedure and the `O(lg n)` rotation count), the chapter notes on the origin of AVL trees (p. 358), Section 13.2 on rotations (pp. 335 to 337), and Lemma 13.1 for the red-black height bound used in the comparison (pp. 333 to 334).
