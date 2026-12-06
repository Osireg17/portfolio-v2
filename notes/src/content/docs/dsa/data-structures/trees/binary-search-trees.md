---
title: Binary Search Trees
description: "A binary tree with an ordering rule: search, insert, delete, minimum, successor and sorted traversal in O(h). Why the height is the whole story, with a tested Java and Python class and a step-through of insert, search and delete."
sidebar:
  order: 2
---

A **binary search tree** (BST) is a [binary tree](/notes/dsa/data-structures/trees/binary-trees/) whose keys are arranged so that a search can throw half of what is left away at every step. It gives you what Skiena calls fast search **and** flexible update: a sorted array searches in `O(log n)` but needs `O(n)` to insert, an unsorted linked list inserts in `O(1)` but needs `O(n)` to search (Section 3.4, p. 81).

:::note[The invariant]
For every node `x`, every key in the left subtree of `x` is at most `x.key`, and every key in the right subtree is at least `x.key` (CLRS p. 313). The rule holds for **every** node, not just between a node and its children: a key in the right subtree of the root must be larger than the root even if it sits ten levels down on the left of something else. Every operation below preserves it, and every one of them costs `O(h)`, where `h` is the height of the tree.
:::

## At a glance

| Operation | Time | Notes |
|-----------|------|-------|
| `contains(k)` | `O(h)` | One path from the root |
| `insert(k)` | `O(h)` | One path down, then attach a leaf. No other node moves |
| `delete(k)` | `O(h)` | Find the node, then one of three cases. The two-children case also walks to the successor |
| `min()`, `max()` | `O(h)` | Follow left (or right) links to the end |
| `successor(k)`, `predecessor(k)` | `O(h)` | The next larger (or smaller) key |
| Sorted traversal | `Θ(n)` | An inorder walk |
| Space | `Θ(n)` | One node per key, plus `O(h)` stack for recursion |

CLRS states the bound once for all of them: search, minimum, maximum, successor and predecessor each run in `O(h)` (Theorem 12.2, p. 319), and insert and delete are `O(h)` as well (pp. 322 and 325). Sedgewick and Wayne put it as "all operations take time proportional to the height of the tree, in the worst case" (Proposition E, p. 412).

**The height is the whole story.** Between `⌊lg n⌋` for a perfectly balanced tree and `n − 1` for a chain, the same `n` keys can give a tree where each operation is logarithmic or one where each is linear. Which one you get depends on the order the keys arrive. The next three pages are about forcing the good case.

## How it works

**Search.** Compare `k` with the root. If equal you are done. If smaller, the key cannot be in the right subtree, so go left. If larger, go right. Stop at a match or at an empty link. The nodes visited form a simple path downward (CLRS p. 316).

**Insert.** Search for `k`. If it is absent the search ends at an empty link, and that link is exactly where `k` belongs. Attach a new leaf there. A trailing `parent` pointer remembers the last node visited, because by the time `x` becomes `null` we have gone one step too far (CLRS pp. 321 to 322).

**Delete.** There are three cases, depending on the children of the node `z` being removed (CLRS pp. 322 to 325):

1. **No children.** Unlink it.
2. **One child.** Replace it with that child.
3. **Two children.** Find its **successor** `y`, the leftmost node of the right subtree. `y` has no left child (otherwise that child would be smaller and `y` would not be leftmost). Put `y` in `z`'s place. Since `y` is the next key in order, the invariant still holds.

The code in this page does case 3 by **copying** `y`'s key into `z`'s node and then deleting `y`'s old node, which now falls into case 1 or 2. CLRS instead **moves the node** with `TRANSPLANT`, so `z` is the node that disappears and no key is ever copied between nodes (pp. 324 to 325). That distinction matters if anything outside the tree holds a reference to a node, such as an iterator or a cache. Copying a key would silently change what that reference means.

Step through all three operations. The default tree is 8, 3, 10, 1, 6, 14, 4, 7, 13, and each example shows a different case. Try delete with **Two children** and watch the key move up.

<iframe class="viz" src="/notes/viz/binary-search-tree/walkthrough.html" title="Binary search tree" loading="lazy" allowfullscreen style="height:860px"></iframe>

The walkthrough code leaves out the size counter that the full class below keeps.

## Successor without parent pointers

CLRS gives two cases for the successor of a node `x`: if `x` has a right subtree, it is the minimum of that subtree. Otherwise it is the lowest ancestor whose left child is also an ancestor, found by climbing parent pointers (p. 319).

When you start from a **key** rather than a node, and the tree has no parent pointers, there is a simpler single loop from the root. Whenever `k` is smaller than the current node, that node is a candidate for the answer, so remember it and go left to look for a closer one. Otherwise the node and everything on its left are too small, so go right. The last remembered candidate is the successor. The code below does this in `O(h)`.

## A complete Java implementation

The code stores distinct `int` keys, like a set. It compiled with `javac --release 17` and was compared with `java.util.TreeSet` over 1,500 random sequences of inserts, deletes, lookups, minimum, maximum and successor queries, checking the size and the inorder list after each sequence.

```java
public class Bst {
    private static final class Node {
        int key;
        Node left, right;
        Node(int key) { this.key = key; }
    }

    private Node root;
    private int size;

    public int size() { return size; }

    public boolean contains(int k) {
        Node x = root;
        while (x != null && k != x.key)
            x = k < x.key ? x.left : x.right;       // the other side cannot hold k
        return x != null;
    }

    public boolean insert(int k) {
        Node parent = null, x = root;
        while (x != null) {                         // descend to the empty spot where k belongs
            parent = x;
            if (k == x.key) return false;           // already present: sets have no duplicates
            x = k < x.key ? x.left : x.right;
        }
        Node z = new Node(k);
        if (parent == null) root = z;               // the tree was empty
        else if (k < parent.key) parent.left = z;
        else parent.right = z;
        size++;
        return true;
    }

    public boolean delete(int k) {
        int before = size;
        root = delete(root, k);
        return size < before;
    }

    private Node delete(Node x, int k) {            // returns the new root of this subtree
        if (x == null) return null;                 // k is not in the tree
        if (k < x.key) x.left = delete(x.left, k);
        else if (k > x.key) x.right = delete(x.right, k);
        else {
            if (x.left == null) { size--; return x.right; }   // no left child: promote the right
            if (x.right == null) { size--; return x.left; }   // no right child: promote the left
            Node s = x.right;                       // two children: the successor is the
            while (s.left != null) s = s.left;      // leftmost node of the right subtree
            x.key = s.key;                          // copy its key up ...
            x.right = delete(x.right, s.key);       // ... then delete the successor, which has no left child
        }
        return x;
    }

    public Integer min() {
        if (root == null) return null;
        Node x = root;
        while (x.left != null) x = x.left;
        return x.key;
    }

    public Integer max() {
        if (root == null) return null;
        Node x = root;
        while (x.right != null) x = x.right;
        return x.key;
    }

    /** The smallest key strictly greater than k, or null. */
    public Integer successor(int k) {
        Integer best = null;
        Node x = root;
        while (x != null) {
            if (k < x.key) { best = x.key; x = x.left; }   // x could be the answer, look for something smaller
            else x = x.right;                              // x and its left subtree are too small
        }
        return best;
    }

    public List<Integer> inorder() {
        List<Integer> out = new ArrayList<>();
        Deque<Node> stack = new ArrayDeque<>();
        Node x = root;
        while (x != null || !stack.isEmpty()) {
            while (x != null) { stack.push(x); x = x.left; }
            x = stack.pop();
            out.add(x.key);
            x = x.right;
        }
        return out;
    }

    public int height() { return height(root); }
    private static int height(Node x) { return x == null ? -1 : 1 + Math.max(height(x.left), height(x.right)); }
}
```

(Add `import java.util.*;` at the top.)

## The same in Python

The Python version is a direct translation. It gave the same results and the same heights as the Java on all 1,500 sequences, and matched a sorted list queried with `bisect`.

```python
class Bst:
    class _Node:
        __slots__ = ("key", "left", "right")

        def __init__(self, key):
            self.key = key
            self.left = None
            self.right = None

    def __init__(self):
        self._root = None
        self._size = 0

    def __len__(self):
        return self._size

    def contains(self, k):
        x = self._root
        while x is not None and k != x.key:
            x = x.left if k < x.key else x.right    # the other side cannot hold k
        return x is not None

    def insert(self, k):
        parent, x = None, self._root
        while x is not None:                        # descend to the empty spot where k belongs
            parent = x
            if k == x.key:
                return False                        # already present: sets have no duplicates
            x = x.left if k < x.key else x.right
        z = Bst._Node(k)
        if parent is None:
            self._root = z                          # the tree was empty
        elif k < parent.key:
            parent.left = z
        else:
            parent.right = z
        self._size += 1
        return True

    def delete(self, k):
        before = self._size
        self._root = self._delete(self._root, k)
        return self._size < before

    def _delete(self, x, k):                        # returns the new root of this subtree
        if x is None:
            return None                             # k is not in the tree
        if k < x.key:
            x.left = self._delete(x.left, k)
        elif k > x.key:
            x.right = self._delete(x.right, k)
        else:
            if x.left is None:                      # no left child: promote the right
                self._size -= 1
                return x.right
            if x.right is None:                     # no right child: promote the left
                self._size -= 1
                return x.left
            s = x.right                             # two children: the successor is the
            while s.left is not None:               # leftmost node of the right subtree
                s = s.left
            x.key = s.key                           # copy its key up ...
            x.right = self._delete(x.right, s.key)  # ... then delete the successor, which has no left child
        return x

    def min(self):
        x = self._root
        if x is None:
            return None
        while x.left is not None:
            x = x.left
        return x.key

    def max(self):
        x = self._root
        if x is None:
            return None
        while x.right is not None:
            x = x.right
        return x.key

    def successor(self, k):
        """The smallest key strictly greater than k, or None."""
        best, x = None, self._root
        while x is not None:
            if k < x.key:
                best = x.key                        # x could be the answer, look for something smaller
                x = x.left
            else:
                x = x.right                         # x and its left subtree are too small
        return best

    def inorder(self):
        out, stack, x = [], [], self._root
        while x is not None or stack:
            while x is not None:
                stack.append(x)
                x = x.left
            x = stack.pop()
            out.append(x.key)
            x = x.right
        return out

    def height(self):
        def h(x):
            return -1 if x is None else 1 + max(h(x.left), h(x.right))
        return h(self._root)
```

## How tall does it get?

**Sorted input is the worst case.** Insert 1, 2, 3, ... in order and every key is larger than everything before it, so each goes to the right of the last. The tree is a linked list of height `n − 1`, and every operation is `O(n)`. The walkthrough's **Sorted input** example shows it. Real data is often partly sorted (timestamps, ids), so this is a real hazard, not a contrived one.

**Random input is the good case.** Sedgewick and Wayne show that a search hit in a BST built from `N` random keys costs about `2 ln N`, which is about `1.39 lg N` compares (Proposition C, p. 403). That is about 39 percent more than binary search on a sorted array, but with logarithmic insertion too (p. 404). The expected *height* is larger, because it is set by the longest path rather than the average one: Robson showed it is logarithmic, and Devroye that it approaches `2.99 lg N` (p. 412).

A simulation (Python, 20 random trees of each size, distinct random keys) agrees:

| `n` | average compares for a hit | `2 ln n` | average height | `lg n` |
|-----|------|------|------|------|
| 1,000 | 11.8 | 13.8 | 20.6 | 10.0 |
| 10,000 | 16.8 | 18.4 | 31.1 | 13.3 |
| 100,000 | 21.1 | 23.0 | 39.5 | 16.6 |

`2 ln n` is the leading term and the true average sits a little below it, as the table shows. The height is about twice `lg n`, so even random trees are noticeably taller than a perfect one. A tree guaranteed to stay near `lg n` regardless of input order needs the balancing on the following pages: [AVL trees](/notes/dsa/data-structures/trees/avl-trees/), [red-black trees](/notes/dsa/data-structures/trees/red-black-trees/) and [B-trees](/notes/dsa/data-structures/trees/b-trees/).

**Deletion can unbalance too.** Always replacing with the successor is lopsided: every deletion shortens the right side. Sedgewick and Wayne say this eager Hibbard deletion is typically effective, but that performance in large applications can become a bit problematic, and set an exercise to measure it (p. 411, Exercise 3.2.42 on p. 422). La Rocca's code takes the maximum of the left subtree, the predecessor, instead (Grokking Data Structures, p. 196), and points out the mirror-image problem: always taking from the left makes the left branch smaller, so after many deletions the tree is fairly skewed (p. 200). Either choice is correct.

## Edge cases and pitfalls

- **Duplicates.** The invariant above allows equal keys on either side. This class makes it a set and rejects duplicates. To store counts, keep a counter in the node. To allow duplicates, always send them the same way, and remember that `delete` then removes one copy.
- **Empty tree.** `min`, `max` and `successor` return `null` and `contains` returns `false`. `delete` of the only node must set `root = null`, which the recursive version does through its return value.
- **Deleting the root.** The recursive form returns the new root, so assigning `root = delete(root, k)` handles it. The iterative form needs a special case for a missing parent, which is what `TRANSPLANT` checks first (CLRS p. 324).
- **The successor of the maximum** is `null`. Check for it rather than dereferencing.
- **Comparing wrongly.** The invariant is about subtrees, not just children. A node that is only larger than its parent can still be in the wrong place. When you validate a tree, pass down the allowed range, or check that an inorder walk is strictly increasing.
- **Recursion depth.** On a chain, `delete` recurses `n` deep. The loops (`contains`, `insert`, `min`, `successor`) do not.
- **Mutating a key** that is already in the tree breaks the invariant without any error.
- **Sorted loads.** Shuffle keys before a bulk insert, or build from a sorted list by choosing the middle as root, to avoid the chain.

## Comparison

| | BST (unbalanced) | Sorted array | [Hash table](/notes/dsa/data-structures/hashing/separate-chaining/) |
|--|------------------|--------------|------------|
| Search | `O(h)` | `O(log n)` | `O(1)` expected |
| Insert, delete | `O(h)` | `O(n)` | `O(1)` expected |
| Minimum, successor, range | `O(h)` | `O(1)` / `O(log n)` | `O(n)` |
| Sorted order | `Θ(n)` walk | Already sorted | Needs a sort |
| Worst case | `O(n)` | `O(n)` update | `O(n)` (many collisions) |

Choose a BST over a hash table when you need **ordered** operations: next larger key, range queries, the minimum, or iteration in order. Java's `TreeMap` and `TreeSet` are balanced trees (red-black), not plain BSTs.

## Interview use

| Problem | LeetCode | Idea |
|---------|----------|------|
| Validate Binary Search Tree | 98 | Pass an allowed `(low, high)` range down, or check the inorder walk is increasing |
| Search in a Binary Search Tree | 700 | The `contains` loop |
| Insert into a Binary Search Tree | 701 | The `insert` loop |
| Delete Node in a BST | 450 | The three cases above |
| Kth Smallest Element in a BST | 230 | Inorder walk, stop at the `k`th |
| Lowest Common Ancestor of a BST | 235 | Walk down: the first node between `p` and `q` is the answer |
| Inorder Successor in BST | 285 | The `successor` loop (this one needs LeetCode Premium) |
| Convert Sorted Array to Binary Search Tree | 108 | Middle element as the root, recurse on each half |

More tree recursion, including path sums, is in [Tree DFS and Subtree Recursion](/notes/leetcode-patterns/tree-dfs-and-subtree-recursion/).

The sentence to say: "Each comparison discards a subtree, so operations cost the height. That is logarithmic if the tree is balanced, but a sorted insert order makes it a list, so I would use a self-balancing tree in production."

## Key takeaways

- A BST keeps smaller keys on the left and larger on the right **at every node**, so search, insert, delete, minimum and successor each follow one path and cost `O(h)`.
- An inorder walk visits keys in sorted order in `Θ(n)`.
- Delete has three cases. A node with two children is replaced by its successor, which has no left child, so removing the successor is easy.
- Height is between `lg n` and `n − 1`. Random insertion gives about `2.99 lg n`, sorted insertion gives a chain.
- Self-balancing trees exist to guarantee `O(log n)` whatever order the keys arrive in.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Chapter 12: the BST property (pp. 313 to 314), querying and Theorem 12.2 (pp. 316 to 319), insertion (pp. 321 to 322), deletion and `TRANSPLANT` (pp. 322 to 325).
- Sedgewick and Wayne, *Algorithms* (4th ed.), Section 3.2: Propositions C and D on average cost (pp. 403 to 404), Hibbard deletion (pp. 410 to 411), Proposition E and the average height (p. 412), Exercise 3.2.42 (p. 422).
- Skiena, *The Algorithm Design Manual* (2nd ed.), Section 3.4: binary search trees as the combination of fast search and flexible update (p. 81).
- La Rocca, *Grokking Data Structures*, Chapter 11: BST deletion using the maximum of the left subtree (p. 196), traversal orders (p. 197), and sorted insertion and repeated deletion as sources of a skewed tree (pp. 199 to 200).
