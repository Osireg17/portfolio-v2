---
title: Red-Black Trees
description: "A binary search tree with a colour bit on every node that guarantees height at most 2 lg(n + 1). The five properties, why they bound the height, insertion in three cases with at most two rotations, and a tested Java and Python tree with a step-through."
sidebar:
  order: 4
---

A **red-black tree** is a [binary search tree](/notes/dsa/data-structures/trees/binary-search-trees/) in which every node carries one extra bit, its colour, and a few rules about colours keep the tree from ever getting much more than twice as tall as it needs to be. The rules are looser than an [AVL tree](/notes/dsa/data-structures/trees/avl-trees/)'s, so the tree is a little taller, but restoring them after an update takes less restructuring. Java's `TreeMap` and `TreeSet` are red-black trees.

:::note[The invariant]
A red-black tree satisfies five properties (CLRS pp. 331 to 332):

1. Every node is red or black.
2. The root is black.
3. Every leaf, meaning every empty `null` child, is black.
4. If a node is red, both its children are black.
5. For every node, all simple paths from it down to a leaf contain the **same number of black nodes**.

Property 4 means red nodes never come in a row, and property 5 means every root-to-leaf path has the same number of black nodes. So the longest path, which alternates red and black, is at most twice the shortest, which is all black.
:::

## At a glance

| Operation | Time | Rotations | Notes |
|-----------|------|-----------|-------|
| `contains(k)`, `min`, `max`, `successor` | `O(log n)` | 0 | Plain BST code. The colours are ignored |
| `insert(k)` | `O(log n)` | At most 2 | CLRS p. 346 |
| `delete(k)` | `O(log n)` | At most 3 | CLRS p. 354 |
| Space | `Θ(n)` | | One bit per node |

## Why the height is logarithmic

Define the **black-height** `bh(x)` of a node as the number of black nodes on any path from `x` down to a leaf, not counting `x` itself. Property 5 makes this well defined (CLRS p. 332). Two facts give the bound.

1. **A subtree with black-height `b` has at least `2^b − 1` internal nodes.** The proof is by induction. A child is black or red; a black child has black-height `b − 1` and a red child has black-height `b`, so each child's subtree has at least `2^(b−1) − 1` internal nodes, and the two together with the node itself give `2^b − 1`.
2. **At least half the nodes on any root-to-leaf path are black**, because property 4 forbids two reds in a row. So the root's black-height is at least `h / 2`.

Putting them together: `n ≥ 2^(h/2) − 1`, which rearranges to

```
h ≤ 2 · lg(n + 1)
```

That is **Lemma 13.1** (CLRS pp. 333 to 334). Compare AVL's `1.44 lg n`: a red-black tree can be up to about 39 percent taller in the worst case.

### Another way to see it

Sedgewick and Wayne introduce red-black trees as a binary encoding of **2-3 trees**: a red link glues a node to its parent so the pair acts as one 3-node (Section 3.3, from p. 432). CLRS Exercise 13.1-4 gives the same picture the other way around: let each black node absorb its red children, and every node then has between 2 and 4 children with all leaves at the same depth (p. 335). That is a [B-tree](/notes/dsa/data-structures/trees/b-trees/) with minimum degree 2. The colours are bookkeeping for "this node is really part of its parent".

## Rotations

The rotation is the same operation as in an AVL tree: a few pointer changes that keep the inorder order (CLRS Section 13.2, pp. 335 to 337). A rotation changes the shape but not the keys, so it never breaks the BST property. What the colour rules add is a recipe for when to rotate and when to just recolour.

## How insertion works

1. Insert as in a plain BST, and colour the new node **red**. A red node changes no black count, so property 5 still holds. Only property 2 (the new node is the root) or property 4 (its parent is red) can be broken (CLRS p. 340).
2. While the new node `z` has a **red parent** `p`, there is a grandparent `g` (a red node is never the root), and what to do depends on the **uncle**, `g`'s other child:

| Case | Uncle | Where is `z`? | Action | Then |
|------|-------|---------------|--------|------|
| 1 | Red | Anywhere | Paint `p` and the uncle black and `g` red | Continue from `g`, two levels higher |
| 2 | Black | Inner child (zig-zag) | Rotate `p` toward the outside | Falls into case 3 |
| 3 | Black | Outer child (straight line) | Paint `p` black and `g` red, rotate `g` | Done: the loop ends |

3. Finally paint the root black. Case 1 can paint it red, and recolouring the root black adds one to every path, which keeps property 5.

Case 1 does no rotation and moves the problem up. Cases 2 and 3 fix it locally. Because case 2 falls into case 3 and case 3 ends the loop, an insert does **at most two rotations** (CLRS p. 346). When the parent is a right child, every case is the mirror image.

Step through it. The presets show each case: case 1 recolours, case 3 rotates once, case 2 then 3 rotates twice. The ring colours mark `z` in green, the red parent in red, and the grandparent and uncle in blue. **Sorted keys** inserts 1 to 6 in order and then 7. A plain BST would be a chain.

<iframe class="viz" src="/notes/viz/red-black-tree/walkthrough.html" title="Red-black tree insertion" loading="lazy" allowfullscreen style="height:900px"></iframe>

## Deletion, briefly

Deletion works like BST deletion (splice the node out, using its successor if it has two children) followed by a fix-up. Removing a **red** node breaks nothing. Removing a **black** node leaves every path through that spot one black short, so the fix-up either borrows a black from a nearby red node with a rotation and a recolouring, or recolours to push the shortage up a level and tries again. CLRS splits it into four cases and shows the loop does at most three rotations (Section 13.4, pp. 347 to 354). The delete fix-up is roughly as long again as the insertion code, so it is not reproduced here. The insertion code below is complete and tested, and `delete` is the part to take from CLRS or from a library when you need it.

## A complete Java implementation (insert and search)

Distinct `int` keys. It compiled with `javac --release 17` and was compared with `java.util.TreeSet` over 1,502 sequences of inserts and lookups, including 300 keys in ascending order and in descending order. After every operation the test checked all five properties, the parent pointers, and the BST order, plus the size and inorder list.

```java
import java.util.*;

public class RedBlackTree {
    private static final boolean RED = true, BLACK = false;

    private static final class Node {
        int key;
        boolean color = RED;                        // a new node is always red
        Node left, right, parent;
        Node(int key) { this.key = key; }
    }

    private Node root;
    private int size;

    public int size() { return size; }

    private static boolean isRed(Node x) { return x != null && x.color == RED; }   // null leaves are black

    private void rotateLeft(Node x) {               // x's right child y takes x's place
        Node y = x.right;
        x.right = y.left;
        if (y.left != null) y.left.parent = x;
        y.parent = x.parent;
        if (x.parent == null) root = y;
        else if (x == x.parent.left) x.parent.left = y;
        else x.parent.right = y;
        y.left = x;
        x.parent = y;
    }

    private void rotateRight(Node y) {              // the mirror image
        Node x = y.left;
        y.left = x.right;
        if (x.right != null) x.right.parent = y;
        x.parent = y.parent;
        if (y.parent == null) root = x;
        else if (y == y.parent.left) y.parent.left = x;
        else y.parent.right = x;
        x.right = y;
        y.parent = x;
    }

    public boolean contains(int k) {
        Node x = root;
        while (x != null && k != x.key) x = k < x.key ? x.left : x.right;
        return x != null;
    }

    public boolean insert(int k) {
        Node parent = null, x = root;
        while (x != null) {                         // an ordinary BST descent
            parent = x;
            if (k == x.key) return false;
            x = k < x.key ? x.left : x.right;
        }
        Node z = new Node(k);                       // red, so black heights are unchanged
        z.parent = parent;
        if (parent == null) root = z;
        else if (k < parent.key) parent.left = z;
        else parent.right = z;
        size++;
        fixInsert(z);
        return true;
    }

    private void fixInsert(Node z) {
        while (isRed(z.parent)) {                   // red parent: two reds in a row
            Node p = z.parent, g = p.parent;        // g exists: a red node is never the root
            if (p == g.left) {
                Node uncle = g.right;
                if (isRed(uncle)) {                 // case 1: red uncle
                    p.color = BLACK;
                    uncle.color = BLACK;
                    g.color = RED;
                    z = g;                          // the problem may now be at g
                } else {
                    if (z == p.right) {             // case 2: z is an inner child
                        z = p;
                        rotateLeft(z);
                        p = z.parent;
                    }
                    p.color = BLACK;                // case 3: z is an outer child
                    g.color = RED;
                    rotateRight(g);
                }
            } else {                                // symmetric: left and right swapped
                Node uncle = g.left;
                if (isRed(uncle)) {
                    p.color = BLACK;
                    uncle.color = BLACK;
                    g.color = RED;
                    z = g;
                } else {
                    if (z == p.left) {
                        z = p;
                        rotateRight(z);
                        p = z.parent;
                    }
                    p.color = BLACK;
                    g.color = RED;
                    rotateLeft(g);
                }
            }
        }
        root.color = BLACK;                         // case 1 may have painted the root red
    }

    public int height() { return height(root); }
    private static int height(Node x) { return x == null ? -1 : 1 + Math.max(height(x.left), height(x.right)); }
}
```

## The same in Python

A direct translation. It built the **same trees with the same colours** as the Java, node for node, on all 1,502 sequences (byte-identical output), and passed the same checks.

```python
RED, BLACK = True, False

class RedBlackTree:
    class _Node:
        __slots__ = ("key", "color", "left", "right", "parent")

        def __init__(self, key):
            self.key = key
            self.color = RED                        # a new node is always red
            self.left = None
            self.right = None
            self.parent = None

    def __init__(self):
        self._root = None
        self._size = 0

    def __len__(self):
        return self._size

    @staticmethod
    def _is_red(x):
        return x is not None and x.color == RED     # None leaves are black

    def _rotate_left(self, x):                      # x's right child y takes x's place
        y = x.right
        x.right = y.left
        if y.left is not None:
            y.left.parent = x
        y.parent = x.parent
        if x.parent is None:
            self._root = y
        elif x is x.parent.left:
            x.parent.left = y
        else:
            x.parent.right = y
        y.left = x
        x.parent = y

    def _rotate_right(self, y):                     # the mirror image
        x = y.left
        y.left = x.right
        if x.right is not None:
            x.right.parent = y
        x.parent = y.parent
        if y.parent is None:
            self._root = x
        elif y is y.parent.left:
            y.parent.left = x
        else:
            y.parent.right = x
        x.right = y
        y.parent = x

    def contains(self, k):
        x = self._root
        while x is not None and k != x.key:
            x = x.left if k < x.key else x.right
        return x is not None

    def insert(self, k):
        parent, x = None, self._root
        while x is not None:                        # an ordinary BST descent
            parent = x
            if k == x.key:
                return False
            x = x.left if k < x.key else x.right
        z = RedBlackTree._Node(k)                   # red, so black heights are unchanged
        z.parent = parent
        if parent is None:
            self._root = z
        elif k < parent.key:
            parent.left = z
        else:
            parent.right = z
        self._size += 1
        self._fix_insert(z)
        return True

    def _fix_insert(self, z):
        red = RedBlackTree._is_red
        while red(z.parent):                        # red parent: two reds in a row
            p = z.parent
            g = p.parent                            # g exists: a red node is never the root
            if p is g.left:
                uncle = g.right
                if red(uncle):                      # case 1: red uncle
                    p.color = BLACK
                    uncle.color = BLACK
                    g.color = RED
                    z = g                           # the problem may now be at g
                else:
                    if z is p.right:                # case 2: z is an inner child
                        z = p
                        self._rotate_left(z)
                        p = z.parent
                    p.color = BLACK                 # case 3: z is an outer child
                    g.color = RED
                    self._rotate_right(g)
            else:                                   # symmetric: left and right swapped
                uncle = g.left
                if red(uncle):
                    p.color = BLACK
                    uncle.color = BLACK
                    g.color = RED
                    z = g
                else:
                    if z is p.left:
                        z = p
                        self._rotate_right(z)
                        p = z.parent
                    p.color = BLACK
                    g.color = RED
                    self._rotate_left(g)
        self._root.color = BLACK                    # case 1 may have painted the root red

    def height(self):
        def h(x):
            return -1 if x is None else 1 + max(h(x.left), h(x.right))
        return h(self._root)
```

## Measured heights

| Keys inserted | Red-black height | AVL height | `⌊lg n⌋` | `2 lg(n + 1)` |
|---------------|------------------|------------|----------|----------------|
| 100,000 ascending | 30 | 16 | 16 | 33.2 |
| 100,000 random | 19 | 19 | 16 | 33.2 |

On random input they are the same. On **sorted** input the red-black tree is almost twice as tall as the AVL tree, because it tolerates imbalance up to the factor of two that the bound allows. Over 50,000 random inserts no insert did more than 2 rotations (average 0.58). Over 100,000 ascending inserts none did more than 1.

## Left-leaning red-black trees

Sedgewick and Wayne use a variant in which only left links may be red, which makes the code much shorter (Section 3.3, pp. 432 to 447). CLRS notes the catch: operations on left-leaning trees do not limit the number of rotations per operation to a constant, which matters for some applications (chapter notes, p. 358).

## Edge cases and pitfalls

- **New nodes are red, the root is black.** Forgetting the last line `root.color = BLACK` leaves a red root after case 1.
- **`null` is black.** Treat a missing child as black everywhere. The helper `isRed(null)` is `false`.
- **Recompute the parent after case 2.** After rotating, the new parent of `z` has changed, so `p = z.parent`. Using the old `p` paints the wrong node.
- **Case 2 is not a separate exit.** After it, fall straight into case 3.
- **Rotations must update the parent pointer and the root.** The three-way test on whether `x` was the root, a left child or a right child is where most rotation bugs live.
- **Symmetry.** The mirror branch is easy to mistype. Write the left half, copy it, and swap `left` and `right` throughout.
- **The grandparent always exists** inside the loop, because a red parent cannot be the root.

## Comparison

| | Red-black | [AVL](/notes/dsa/data-structures/trees/avl-trees/) | [B-tree](/notes/dsa/data-structures/trees/b-trees/) |
|--|-----------|-----|---------|
| Height bound | `2 lg(n + 1)` | `1.44 lg n` | `log_t((n + 1) / 2)` |
| Lookup | Slightly slower | Fastest binary tree | Fewest node visits |
| Insert rotations | `≤ 2` | `≤ 1` | Splits instead |
| Delete rotations | `≤ 3` | Up to `O(log n)` | Merges and borrows |
| Metadata per node | 1 bit | Height or balance bits | A count and an array of keys |
| Best for | In-memory ordered maps | Read-heavy ordered maps | Disk and database indexes |

## Interview use

Writing a red-black tree is almost never asked. Knowing what it guarantees often is, and so is using an ordered map.

| Problem | LeetCode | Idea |
|---------|----------|------|
| My Calendar I | 729 | A `TreeMap` of start to end: `floorKey` and `ceilingKey` find the neighbours in `O(log n)` |
| Contains Duplicate III | 220 | A `TreeSet` of the last `k` values with `floor` and `ceiling` |
| Data Stream as Disjoint Intervals | 352 | A `TreeMap` of interval starts |

The sentence to say: "It is a binary search tree with a colour bit that bounds the height at twice `lg n`. Insert and delete take `O(log n)` with a constant number of rotations, which is why it is the standard ordered map."

## Key takeaways

- Five colour rules: the root is black, no red node has a red child, and every path has the same number of black nodes.
- Those rules force `h ≤ 2 lg(n + 1)`, so every operation is `O(log n)`.
- Insert a red leaf, then fix a red-red pair by recolouring (case 1) or with one or two rotations (cases 2 and 3). At most two rotations per insert and three per delete.
- AVL trees are shallower, red-black trees restructure less. Both are `O(log n)`.
- A red-black tree is a binary encoding of a 2-3-4 tree (a B-tree with minimum degree 2).

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Chapter 13: the properties and black-height (pp. 331 to 332), Lemma 13.1 (pp. 333 to 334), rotations (pp. 335 to 337), insertion and `RB-INSERT-FIXUP` (pp. 338 to 346, with the at-most-two-rotations remark on p. 346), deletion (pp. 347 to 354, at most three rotations on p. 354), and the chapter notes on left-leaning variants (p. 358). Exercise 13.1-4 (p. 335) relates the structure to 2-3-4 trees.
- Sedgewick and Wayne, *Algorithms* (4th ed.), Section 3.3: red-black BSTs as an encoding of 2-3 trees (from p. 432), Proposition G on the height bound (p. 444) and Proposition I on the cost of operations (p. 447).
