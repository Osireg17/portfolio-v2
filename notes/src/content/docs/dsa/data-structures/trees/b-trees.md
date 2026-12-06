---
title: B-Trees
description: "A search tree whose nodes hold many keys, built to minimise disk reads. The definition, the height bound, search, insertion by splitting full nodes on the way down, and a tested Java and Python tree with a step-through of splits."
sidebar:
  order: 5
---

A **B-tree** is a search tree that is wide instead of tall. Each node holds many keys in sorted order and has one more child than keys, so a single node can fan out hundreds of ways. That matters when reading a node is expensive: on a disk, one read brings in a whole block, so you want each read to rule out as much of the tree as possible. CLRS describes B-trees as balanced search trees designed to work well on disks (Chapter 18), and a tree of height 2 with a branching factor of 1,001 can hold over a billion keys (Figure 18.3, p. 501).

:::note[The invariant]
Fix an integer **minimum degree** `t ≥ 2`. Then (CLRS pp. 501 to 502):

- Every node holds its keys in increasing order, and an internal node with `n` keys has `n + 1` children whose keys fall in the gaps between its keys.
- **All leaves are at the same depth.**
- Every node except the root has at least `t − 1` keys, so every internal node except the root has at least `t` children.
- Every node has at most `2t − 1` keys. A node with exactly `2t − 1` keys is **full**.

The tree stays balanced because it never grows downward: it gets taller only when the root splits.
:::

## At a glance

| Operation | Node reads | CPU time | Notes |
|-----------|------------|----------|-------|
| `contains(k)` | `O(h)` = `O(log_t n)` | `O(t · log_t n)` | Scan the keys in a node, then follow one child |
| `insert(k)` | `O(h)` | `O(t · log_t n)` | One downward pass, splitting any full node it meets |
| `delete(k)` | `O(h)` | `O(t · log_t n)` | Borrow or merge to keep nodes at least `t − 1` full. Not coded here |
| Space | `Θ(n)` | | Nodes are at least half full, except the root |

The height bound is `h ≤ log_t((n + 1) / 2)` (Theorem 18.1, p. 503): the sparsest tree has one key in the root and `t − 1` in every other node, which gives at least 2 nodes at depth 1, `2t` at depth 2, and `2 t^(h−1)` at depth `h`, and counting keys gives `n ≥ 2 t^h − 1`. The minimum branching factor is `t`, so bigger `t` means a flatter tree.

## Why not a binary tree?

A balanced binary tree with a million keys is about 20 levels deep, and if every node were a separate disk read that would be about 20 reads. A B-tree with `t = 500` holds a million keys in 2 or 3 levels. The cost per node is higher, because you scan up to 999 keys inside it, but scanning in memory is much cheaper than a disk read, and a node is sized to fill one block so one read returns all of it. CLRS says branching factors between 50 and 2,000 are typical, and that with the root kept in memory the height-2 tree above needs at most two disk accesses to find any key (p. 501).

Two other facts to know:

- With `t = 2` every internal node has 2, 3 or 4 children, so it is a **2-3-4 tree**, and a [red-black tree](/notes/dsa/data-structures/trees/red-black-trees/) is a binary encoding of one (CLRS p. 502).
- A common variant, the **B+-tree**, keeps all the satellite data in the leaves and only keys in the internal nodes, which maximises the branching factor (CLRS p. 501). Databases typically use that form for indexes. See [Storage Engines, Indexes and Durability](/notes/system-design/data-and-storage/storage-engines-indexes-durability/) for where this shows up in practice.

## Search

Scan the node's keys for the first one that is at least `k`. If it equals `k`, done. Otherwise, if the node is a leaf, `k` is absent, and if not, `k` can only be in the child at that position, so go there (CLRS pp. 504 to 506). Each step reads one node, so the number of node reads is the height plus one.

## Insertion: split on the way down

A plain BST inserts at a leaf. A B-tree inserts at a leaf too, but a leaf may already be full, and then the new key has nowhere to go. There are two ways to handle that: insert and split on the way **back up** (which may cascade), or **split full nodes pre-emptively on the way down**. CLRS uses the second, so the whole insert is a single downward pass (pp. 507 to 511).

To **split** a full node `y` (with `2t − 1` keys) that is a child of a non-full node `x`:

1. The **median** key `y.keys[t − 1]` moves up into `x`, between the pointers to the two halves.
2. The bottom `t − 1` keys stay in `y`, and the top `t − 1` keys (and top `t` children, if any) go to a new node `z`, which becomes `x`'s next child.

Both halves now have exactly `t − 1` keys, which is the minimum. And `x` gained one key, which is why `x` must **not** be full: that is the reason for splitting full nodes before descending into them, so the parent always has room.

If the **root** is full, make a new empty root above it and split the old root as its child. This is the only way the height ever increases (CLRS Figure 18.6, p. 509). That is why all leaves are always at the same depth.

Step through it with `t = 2`, where a full node has 3 keys. **Full leaf: split** shows a split inside the tree, **Full root: tree grows** shows the height increase, and **Bigger nodes, t = 3** shows the median of five keys moving up.

<iframe class="viz" src="/notes/viz/b-tree/walkthrough.html" title="B-tree insertion" loading="lazy" allowfullscreen style="height:900px"></iframe>

## Deletion, briefly

Deleting from a leaf is easy unless it leaves the leaf with fewer than `t − 1` keys. Deleting from an internal node replaces the key by its predecessor or successor from a leaf. To keep every node on the way down at least `t` keys full, the algorithm **borrows** a key from a sibling through the parent, or **merges** two minimal siblings with the key between them. CLRS describes this as another single downward pass (Section 18.3, pp. 513 to 516). The insertion and search code here is complete and tested, and delete is left to the book because it has many cases.

## A complete Java implementation (search and insert)

Distinct `int` keys, with the minimum degree passed to the constructor. It compiled with `javac --release 17` and was compared with `java.util.TreeSet` over 1,506 sequences of inserts and lookups with `t` from 2 to 5, including 300 ascending and 300 descending keys for `t` = 2, 3 and 4. After every operation the test checked that nodes have between `t − 1` and `2t − 1` keys (the root may have fewer), keys are sorted within nodes and within the ranges set by the parents, every internal node has one more child than keys, and all leaves are at the same depth.

```java
import java.util.*;

public class BTree {
    private final int t;                            // minimum degree: every node but the root has at least t - 1 keys

    private final class Node {
        int n;                                      // number of keys currently stored
        final int[] keys = new int[2 * t - 1];      // sorted
        final Node[] child = new Node[2 * t];       // child[i] holds keys between keys[i-1] and keys[i]
        final boolean leaf;
        Node(boolean leaf) { this.leaf = leaf; }
    }

    private Node root;
    private int size;

    public BTree(int t) {
        if (t < 2) throw new IllegalArgumentException("minimum degree must be at least 2");
        this.t = t;
        root = new Node(true);
    }

    public int size() { return size; }

    public boolean contains(int k) { return search(root, k); }

    private boolean search(Node x, int k) {
        int i = 0;
        while (i < x.n && k > x.keys[i]) i++;       // the first key that is >= k
        if (i < x.n && k == x.keys[i]) return true;
        return !x.leaf && search(x.child[i], k);    // otherwise k can only be in child i
    }

    public boolean insert(int k) {
        if (contains(k)) return false;              // a set: ignore duplicates
        if (root.n == 2 * t - 1) {                  // full root: the only way the tree gets taller
            Node s = new Node(false);
            s.child[0] = root;
            root = s;
            splitChild(s, 0);
        }
        insertNonFull(root, k);
        size++;
        return true;
    }

    private void insertNonFull(Node x, int k) {     // x is never full when this is called
        int i = x.n - 1;
        if (x.leaf) {
            while (i >= 0 && k < x.keys[i]) {       // shift larger keys one place right
                x.keys[i + 1] = x.keys[i];
                i--;
            }
            x.keys[i + 1] = k;
            x.n++;
        } else {
            while (i >= 0 && k < x.keys[i]) i--;
            i++;                                    // child i covers k
            if (x.child[i].n == 2 * t - 1) {        // split a full child before descending into it
                splitChild(x, i);
                if (k > x.keys[i]) i++;             // the median moved up into x: which side is k on now?
            }
            insertNonFull(x.child[i], k);
        }
    }

    private void splitChild(Node x, int i) {        // x is not full, x.child[i] is full
        Node y = x.child[i], z = new Node(y.leaf);
        z.n = t - 1;
        for (int j = 0; j < t - 1; j++) z.keys[j] = y.keys[j + t];                  // top t-1 keys go to z
        if (!y.leaf) for (int j = 0; j < t; j++) z.child[j] = y.child[j + t];       // and the top t children
        for (int j = x.n; j > i; j--) x.child[j + 1] = x.child[j];                  // make room in x
        x.child[i + 1] = z;
        for (int j = x.n - 1; j >= i; j--) x.keys[j + 1] = x.keys[j];
        x.keys[i] = y.keys[t - 1];                  // the median key moves up
        y.n = t - 1;
        x.n++;
    }

    public int height() {
        int h = 0;
        for (Node x = root; !x.leaf; x = x.child[0]) h++;
        return h;
    }
}
```

(`insert` calls `contains` first so duplicates are ignored. That costs one extra pass, and an implementation that allows duplicates would skip it.)

## The same in Python

A direct translation using lists for the keys and children. It built the **same tree**, node for node, as the Java on all 1,506 sequences (byte-identical output) and passed the same checks.

```python
class BTree:
    class _Node:
        def __init__(self, leaf):
            self.keys = []                          # sorted
            self.child = []                         # child[i] holds keys between keys[i-1] and keys[i]
            self.leaf = leaf

    def __init__(self, t):
        if t < 2:
            raise ValueError("minimum degree must be at least 2")
        self.t = t                                  # every node but the root has at least t - 1 keys
        self._root = BTree._Node(True)
        self._size = 0

    def __len__(self):
        return self._size

    def contains(self, k):
        x = self._root
        while True:
            i = 0
            while i < len(x.keys) and k > x.keys[i]:    # the first key that is >= k
                i += 1
            if i < len(x.keys) and k == x.keys[i]:
                return True
            if x.leaf:
                return False
            x = x.child[i]                          # otherwise k can only be in child i

    def insert(self, k):
        if self.contains(k):
            return False                            # a set: ignore duplicates
        if len(self._root.keys) == 2 * self.t - 1:  # full root: the only way the tree gets taller
            s = BTree._Node(False)
            s.child.append(self._root)
            self._root = s
            self._split_child(s, 0)
        self._insert_nonfull(self._root, k)
        self._size += 1
        return True

    def _insert_nonfull(self, x, k):                # x is never full when this is called
        i = len(x.keys) - 1
        if x.leaf:
            x.keys.append(0)
            while i >= 0 and k < x.keys[i]:         # shift larger keys one place right
                x.keys[i + 1] = x.keys[i]
                i -= 1
            x.keys[i + 1] = k
        else:
            while i >= 0 and k < x.keys[i]:
                i -= 1
            i += 1                                  # child i covers k
            if len(x.child[i].keys) == 2 * self.t - 1:   # split a full child before descending into it
                self._split_child(x, i)
                if k > x.keys[i]:                   # the median moved up into x: which side is k on now?
                    i += 1
            self._insert_nonfull(x.child[i], k)

    def _split_child(self, x, i):                   # x is not full, x.child[i] is full
        t = self.t
        y = x.child[i]
        z = BTree._Node(y.leaf)
        z.keys = y.keys[t:]                         # top t-1 keys go to z
        if not y.leaf:
            z.child = y.child[t:]                   # and the top t children
            y.child = y.child[:t]
        x.child.insert(i + 1, z)
        x.keys.insert(i, y.keys[t - 1])             # the median key moves up
        y.keys = y.keys[:t - 1]

    def height(self):
        h, x = 0, self._root
        while not x.leaf:
            x = x.child[0]
            h += 1
        return h
```

## Measured heights

Random distinct keys, using the Python code above:

| `t` | Keys `n` | Height | Bound `log_t((n + 1) / 2)` |
|-----|----------|--------|----------------------------|
| 2 | 100,000 | 12 | 15.6 |
| 10 | 100,000 | 4 | 4.7 |
| 100 | 200,000 | 2 | 2.5 |
| 500 | 200,000 | 1 | 1.9 |

Ascending keys are the awkward case for this insertion: with `t = 2`, 100,000 ascending keys gave height 15, against 12 for random keys, because each split leaves the left half at the minimum and nothing is ever added to it again. With `t = 100` and 200,000 ascending keys the height was still 2. The bound holds either way.

## Edge cases and pitfalls

- **Split before descending, not after.** Splitting a child only once you find it is full is what makes a single downward pass possible. Checking afterwards forces a second pass back up.
- **After a split, re-check which half the key goes in.** The median moved up into `x`, so compare `k` with it again (`if (k > x.keys[i]) i++`).
- **Full means `2t − 1`, not `2t`.** An off-by-one here gives nodes that split into unequal halves.
- **Root is special.** It may have as few as one key (or none, when the whole tree is empty), and it is the only node that can split without a parent.
- **Array sizes.** A node needs room for `2t − 1` keys and `2t` children. When shifting during a split, move children before keys or you overwrite them.
- **Choosing `t`.** Pick it so a node fills a disk block or a few cache lines. Too small wastes the idea. Too large makes in-node scans slow, though a binary search inside the node helps.
- **Duplicates.** Decide a policy, as with any search tree.

## Comparison

| | B-tree | [Red-black](/notes/dsa/data-structures/trees/red-black-trees/) | [Hash table](/notes/dsa/data-structures/hashing/separate-chaining/) |
|--|--------|-----------|------------|
| Lookup | `O(log_t n)` reads | `O(log n)` | `O(1)` expected |
| Ordered operations (range, next) | Yes, and cheap in a B+-tree | Yes | No |
| Best when | Data is on disk, or a node fits a cache line | Data is in memory | Only point lookups matter |
| Rebalancing | Splits and merges | Rotations and recolouring | Resizing |

## Interview use

B-trees are rarely coded in an interview. They come up as a **why** question, usually in system design.

| Question | The point to make |
|----------|-------------------|
| Why do databases use B-trees rather than binary trees for indexes? | Wide nodes mean few block reads: a few levels cover billions of keys, and each node read fetches one block |
| Why not a hash index? | A B-tree also supports range scans and ordered iteration |
| What happens when a node fills up? | It splits around the median, the median moves up, and only a root split makes the tree taller |
| Why are all leaves at the same depth? | The tree grows only at the root, so every path is lengthened together |

The sentence to say: "A B-tree packs many keys into each node so that one disk read rules out most of the tree. Full nodes are split around the median, and the tree only gets taller at the root, so it stays perfectly balanced."

## Key takeaways

- A B-tree with minimum degree `t` has nodes of `t − 1` to `2t − 1` keys (the root may have fewer), and all leaves are at the same depth.
- Height is at most `log_t((n + 1) / 2)`, so a large `t` gives a very flat tree and few disk reads.
- Insertion splits any full node on the way down, moving the median up. The tree grows only when the root splits.
- With `t = 2` it is a 2-3-4 tree, which a red-black tree encodes in binary.
- B-trees pay extra CPU inside the node to save expensive reads, which is the right trade on disk and a poor one for a small in-memory set.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Chapter 18: the motivation and Figure 18.3 (p. 501), the definition and the B+-tree variant (pp. 501 to 502), Theorem 18.1 on the height (p. 503), search (pp. 504 to 506), splitting a node and the root (pp. 507 to 509), insertion and Figure 18.7 (pp. 510 to 511), and deletion (pp. 513 to 516).
