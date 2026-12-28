---
title: Interval Trees
description: "Finding which stored intervals overlap a query: a balanced search tree keyed on the start, augmented with the largest end in each subtree, with Java, Python and a step-through walkthrough."
sidebar:
  order: 5
---

An **interval tree** stores intervals, such as meetings with a start and an end, and answers "which of them overlap this one?" while intervals are added and removed.

Two closed intervals `[a, b]` and `[c, d]` **overlap** when `a ≤ d` and `c ≤ b`. Touching ends count.

:::note[The invariant]
It is a balanced [binary search tree](/notes/dsa/data-structures/trees/binary-search-trees/) ordered by each interval's low end, then its high end. Every node also stores `max`: the **largest high end anywhere in its subtree**.
:::

## At a glance

`n` is the number of intervals and `k` the number returned.

| Operation | Cost |
|-----------|------|
| Insert | `O(log n)` |
| Delete | `O(log n)` |
| Find one overlap | `O(log n)` |
| Find all overlaps | `O(min(n, (k + 1) log n))` |
| Space | `O(n)` |

## Keeping max up to date

A node's `max` needs only its own interval and its two children:

```text
max = the largest of: own high end, left child's max, right child's max
```

So an insert or delete fixes it on the way back up the search path, and a rotation fixes the two nodes it moves. This is called **augmenting** a tree: storing extra information that can be rebuilt from the children alone. The bounds of the balanced tree are unchanged. CLRS build it on a red-black tree. The code below uses the [AVL](/notes/dsa/data-structures/trees/avl-trees/) rotations, which are shorter.

## Finding one overlap

Start at the root and stop at the first interval that overlaps the query `[lo, hi]`. Otherwise choose one side:

- **Go left** if there is a left child and its `max ≥ lo`.
- **Otherwise go right.**

Why one side is enough:

- If the search goes right, every interval on the left ends before `lo`, so none of them can overlap.
- If it goes left, some interval on the left ends at `max ≥ lo`. If that one does not overlap, it must start after `hi`. Every interval on the right starts no earlier, so they start after `hi` too.

## Finding all overlaps

Visit the tree in order, skipping what cannot match:

- Skip a whole subtree when its `max < lo`: everything in it ends too early.
- Skip the right subtree when the node's low end is greater than `hi`: everything there starts too late.

## Implementation

Intervals are closed, with `lo ≤ hi`. Each distinct interval is stored once.

```java
import java.util.*;

final class IntervalTree {
    private static final class Node {
        int lo, hi, max, height = 1;
        Node left, right;
        Node(int lo, int hi) { this.lo = lo; this.hi = hi; max = hi; }
    }

    private Node root;
    private boolean changed;

    boolean add(int lo, int hi) {                       // false if already stored
        check(lo, hi);
        changed = false;
        root = add(root, lo, hi);
        return changed;
    }

    boolean remove(int lo, int hi) {                    // false if absent
        check(lo, hi);
        changed = false;
        root = remove(root, lo, hi);
        return changed;
    }

    int[] findOne(int lo, int hi) {                     // any one overlap, or null
        check(lo, hi);
        Node x = root;
        while (x != null && !(x.lo <= hi && lo <= x.hi))
            x = (x.left != null && x.left.max >= lo) ? x.left : x.right;
        return x == null ? null : new int[] {x.lo, x.hi};
    }

    List<int[]> findAll(int lo, int hi) {               // every overlap, ordered by (lo, hi)
        check(lo, hi);
        List<int[]> out = new ArrayList<>();
        collect(root, lo, hi, out);
        return out;
    }

    private void collect(Node x, int lo, int hi, List<int[]> out) {
        if (x == null || x.max < lo) return;            // everything here ends too early
        collect(x.left, lo, hi, out);
        if (x.lo <= hi && lo <= x.hi) out.add(new int[] {x.lo, x.hi});
        if (x.lo <= hi) collect(x.right, lo, hi, out);  // otherwise the right side starts too late
    }

    private Node add(Node x, int lo, int hi) {
        if (x == null) { changed = true; return new Node(lo, hi); }
        int c = compare(lo, hi, x);
        if (c < 0) x.left = add(x.left, lo, hi);
        else if (c > 0) x.right = add(x.right, lo, hi);
        return balance(x);
    }

    private Node remove(Node x, int lo, int hi) {
        if (x == null) return null;
        int c = compare(lo, hi, x);
        if (c < 0) x.left = remove(x.left, lo, hi);
        else if (c > 0) x.right = remove(x.right, lo, hi);
        else {
            changed = true;
            if (x.left == null) return x.right;
            if (x.right == null) return x.left;
            Node next = x.right;                        // successor takes this node's place
            while (next.left != null) next = next.left;
            x.lo = next.lo;
            x.hi = next.hi;
            x.right = remove(x.right, next.lo, next.hi);
        }
        return balance(x);
    }

    private static int compare(int lo, int hi, Node x) {
        return lo != x.lo ? Integer.compare(lo, x.lo) : Integer.compare(hi, x.hi);
    }

    private static int height(Node x) { return x == null ? 0 : x.height; }

    private static void update(Node x) {
        x.height = 1 + Math.max(height(x.left), height(x.right));
        x.max = x.hi;
        if (x.left != null) x.max = Math.max(x.max, x.left.max);
        if (x.right != null) x.max = Math.max(x.max, x.right.max);
    }

    private static Node rotateRight(Node x) {
        Node y = x.left;
        x.left = y.right;
        y.right = x;
        update(x);                                      // x is now below y, so fix it first
        update(y);
        return y;
    }

    private static Node rotateLeft(Node x) {
        Node y = x.right;
        x.right = y.left;
        y.left = x;
        update(x);
        update(y);
        return y;
    }

    private static Node balance(Node x) {
        update(x);
        int diff = height(x.left) - height(x.right);
        if (diff > 1) {
            if (height(x.left.left) < height(x.left.right)) x.left = rotateLeft(x.left);
            return rotateRight(x);
        }
        if (diff < -1) {
            if (height(x.right.right) < height(x.right.left)) x.right = rotateRight(x.right);
            return rotateLeft(x);
        }
        return x;
    }

    private static void check(int lo, int hi) {
        if (lo > hi) throw new IllegalArgumentException("lo > hi");
    }
}
```

```python
class IntervalTree:
    class Node:
        def __init__(self, lo, hi):
            self.lo, self.hi, self.max = lo, hi, hi
            self.height = 1
            self.left = self.right = None

    def __init__(self):
        self.root = None
        self._changed = False

    def add(self, lo, hi):                              # False if already stored
        self._check(lo, hi)
        self._changed = False
        self.root = self._add(self.root, lo, hi)
        return self._changed

    def remove(self, lo, hi):                           # False if absent
        self._check(lo, hi)
        self._changed = False
        self.root = self._remove(self.root, lo, hi)
        return self._changed

    def find_one(self, lo, hi):                         # any one overlap, or None
        self._check(lo, hi)
        x = self.root
        while x is not None and not (x.lo <= hi and lo <= x.hi):
            x = x.left if x.left is not None and x.left.max >= lo else x.right
        return None if x is None else (x.lo, x.hi)

    def find_all(self, lo, hi):                         # every overlap, ordered by (lo, hi)
        self._check(lo, hi)
        out = []
        self._collect(self.root, lo, hi, out)
        return out

    def _collect(self, x, lo, hi, out):
        if x is None or x.max < lo:                     # everything here ends too early
            return
        self._collect(x.left, lo, hi, out)
        if x.lo <= hi and lo <= x.hi:
            out.append((x.lo, x.hi))
        if x.lo <= hi:                                  # otherwise the right side starts too late
            self._collect(x.right, lo, hi, out)

    def _add(self, x, lo, hi):
        if x is None:
            self._changed = True
            return self.Node(lo, hi)
        if (lo, hi) < (x.lo, x.hi):
            x.left = self._add(x.left, lo, hi)
        elif (lo, hi) > (x.lo, x.hi):
            x.right = self._add(x.right, lo, hi)
        return self._balance(x)

    def _remove(self, x, lo, hi):
        if x is None:
            return None
        if (lo, hi) < (x.lo, x.hi):
            x.left = self._remove(x.left, lo, hi)
        elif (lo, hi) > (x.lo, x.hi):
            x.right = self._remove(x.right, lo, hi)
        else:
            self._changed = True
            if x.left is None:
                return x.right
            if x.right is None:
                return x.left
            nxt = x.right                               # successor takes this node's place
            while nxt.left is not None:
                nxt = nxt.left
            x.lo, x.hi = nxt.lo, nxt.hi
            x.right = self._remove(x.right, nxt.lo, nxt.hi)
        return self._balance(x)

    def _height(self, x):
        return 0 if x is None else x.height

    def _update(self, x):
        x.height = 1 + max(self._height(x.left), self._height(x.right))
        x.max = x.hi
        for child in (x.left, x.right):
            if child is not None:
                x.max = max(x.max, child.max)

    def _rotate_right(self, x):
        y = x.left
        x.left, y.right = y.right, x
        self._update(x)                                 # x is now below y, so fix it first
        self._update(y)
        return y

    def _rotate_left(self, x):
        y = x.right
        x.right, y.left = y.left, x
        self._update(x)
        self._update(y)
        return y

    def _balance(self, x):
        self._update(x)
        diff = self._height(x.left) - self._height(x.right)
        if diff > 1:
            if self._height(x.left.left) < self._height(x.left.right):
                x.left = self._rotate_left(x.left)
            return self._rotate_right(x)
        if diff < -1:
            if self._height(x.right.right) < self._height(x.right.left):
                x.right = self._rotate_right(x.right)
            return self._rotate_left(x)
        return x

    def _check(self, lo, hi):
        if lo > hi:
            raise ValueError("lo > hi")
```

<iframe class="viz" src="/notes/viz/interval-tree/walkthrough.html" title="interval tree walkthrough" loading="lazy" allowfullscreen style="height:1100px"></iframe>

## Why the bounds hold

The tree is height-balanced, so a root-to-leaf path has `O(log n)` nodes. Insert, delete and find-one each follow one path, doing constant work per node.

Find-all visits more than one path, but every extra branch it explores leads towards a result or ends after one path. That gives `O((k + 1) log n)`, and it can never visit more than all `n` nodes.

## Edge cases and pitfalls

- **Ordering by the wrong end.** The tree is ordered by the low end. `max` summarises the high ends.
- **Closed or half-open.** For non-empty half-open intervals `[a, b)` and `[c, d)`, overlap is `a < d` and `c < b`, and the pruning tests change to match. Reject empty intervals when inserting, and treat an empty query as matching nothing: the test would otherwise report that `[2, 2)` overlaps `[1, 3)`.
- **Forgetting max after a rotation.** Update the lower node first, then the new parent.
- **Expecting find-one to return the earliest.** It returns whichever overlap it meets first.
- **Duplicate intervals.** This version stores each distinct interval once. To allow repeats, keep a count.

## Interval tree or something else

| Need | Choice |
|------|--------|
| All intervals known in advance, processed once | [Sort and sweep](/notes/leetcode-patterns/intervals-and-sweep-line/) |
| Intervals that never overlap each other | A sorted map keyed by start |
| How many intervals cover each point of a fixed range | [Segment tree](/notes/dsa/data-structures/advanced/segment-trees/) or [Fenwick tree](/notes/dsa/data-structures/advanced/fenwick-trees/) |
| Overlapping intervals that change, with overlap queries | Interval tree |

## In interviews

A full interval tree is seldom expected. These are the problems where its idea applies, though most have a simpler solution.

| # | Problem | Note |
|---|---------|------|
| 729 | My Calendar I | No overlaps are stored, so a sorted map is enough |
| 731 | My Calendar II | Track the double-booked parts too |
| 715 | Range Module | Keep merged, disjoint intervals |

## Key takeaways

- Order by low end, and store the largest high end of each subtree.
- To find one overlap, go left only if the left `max` reaches the query's low end.
- To find all, prune subtrees that end too early or start too late.
- Augmented values that depend only on the children survive rotations.

## References

- CLRS, *Introduction to Algorithms*, 4th ed.: interval trees and the correctness of the search, pp. 489–494; listing all overlaps is Exercise 17.3-3, p. 495.
