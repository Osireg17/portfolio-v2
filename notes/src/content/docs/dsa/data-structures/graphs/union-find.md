---
title: Union-Find
description: "Disjoint sets that merge: quick-find, quick-union, weighted union and path compression, why the cost is almost constant, with Java, Python and a step-through walkthrough."
sidebar:
  order: 2
---

**Union-find**, also called a **disjoint-set union** (DSU), keeps track of elements split into groups. It answers two questions fast:

- **`find(x)`**: which group is `x` in?
- **`union(x, y)`**: merge the group of `x` with the group of `y`.

Groups only ever merge. They never split, and elements are never removed. That one-way restriction is what makes the structure so cheap.

The classic use is **incremental connectivity in an undirected graph**: edges arrive one at a time, and between arrivals you ask "are these two vertices connected yet?" Re-running a [graph traversal](/notes/leetcode-patterns/graph-bfs-and-dfs/) for each query costs `O(V + E)` in the worst case. Union-find answers in close to constant amortised time. It does not answer reachability in a directed graph: after the single edge `0 → 1` it would report `0` and `1` as connected, although `1` cannot reach `0`.

:::note[The invariant]
Every group is a tree in which each element stores a pointer to its **parent**. The **root** points to itself, and it is the name of the group. Two elements are in the same group **if and only if `find` returns the same root for both**. To merge two different groups, `union` links one root to the other. Its calls to `find` may also shorten paths, without changing which group anything is in.
:::

## At a glance

`n` is the number of elements. The bounds for the last row come from the analysis later on the page.

| Version | `find` | `union` | Note |
|---------|--------|---------|------|
| Quick-find | `O(1)` | `O(n)` | A sequence of `n` unions costs about `n²` |
| Quick-union | `O(n)` worst | `O(n)` worst | Trees can become chains |
| Weighted quick-union | `O(log n)` | `O(log n)` | Depth never exceeds `lg n` |
| Weighted, with path compression | `O(α(n))` amortised | `O(α(n))` amortised | `α(n) ≤ 4` for any `n` you can store |

All versions use `O(n)` space: one or two integer arrays. `α` is the inverse Ackermann function, explained below. **Amortised** means averaged over a whole sequence of operations: a single `find` can still be slow, but the total for `m` operations is small.

## Quick-find: the first attempt

Keep an array `id[]` with one entry per element, holding the name of its group. Two elements are in the same group when their entries are equal, so `find` is one array read.

The cost is in `union`. To merge two groups, every entry holding one group's name must be rewritten to the other's, which means scanning the whole array.

```text
id before:      0 1 2 3 4 5
union(0, 1):    1 1 2 3 4 5     every 0 becomes 1
union(2, 3):    1 1 3 3 4 5     every 2 becomes 3
union(1, 3):    3 3 3 3 4 5     every 1 becomes 3, two entries change
```

Each union touches all `n` entries, so `n` unions cost on the order of `n²`. For a million elements that is around a trillion operations, which is far too slow.

```java
final class QuickFind {
    private final int[] id;

    QuickFind(int n) {
        id = new int[n];
        for (int i = 0; i < n; i++) id[i] = i;
    }

    int find(int p) { return id[p]; }                   // O(1)

    void union(int p, int q) {                          // O(n)
        int a = id[p], b = id[q];
        if (a == b) return;
        for (int i = 0; i < id.length; i++)
            if (id[i] == a) id[i] = b;
    }
}
```

```python
class QuickFind:
    def __init__(self, n):
        self.id = list(range(n))

    def find(self, p):                                  # O(1)
        return self.id[p]

    def union(self, p, q):                              # O(n)
        a, b = self.id[p], self.id[q]
        if a == b:
            return
        for i in range(len(self.id)):
            if self.id[i] == a:
                self.id[i] = b
```

## Quick-union: trees

The fix is to stop relabelling everyone. Let each element store a **parent** instead of a group name, so a group becomes a tree.

- **`find(p)`** climbs parent pointers until it reaches an element that is its own parent. That is the root.
- **`union(p, q)`** finds both roots and makes one point at the other. One pointer changes, so the merge itself is `O(1)` once the roots are known.

The cost has moved from `union` to `find`. With no care over which root goes under which, the trees can degenerate. Joining `0-1`, `1-2`, `2-3`, … produces a single chain, and `find(0)` then walks the whole thing: `O(n)`. Use the quick-union mode of the walkthrough below and pick "A tall chain" to see it.

## Weighted quick-union

Keep a second array, `size[]`, holding the number of elements in each tree (only meaningful at roots). On a union, hang the **smaller** tree under the **larger** one. If they are equal, the second goes under the first.

The effect is that trees stay shallow: **a tree of `N` nodes is never taller than `lg N`.**

Why: an element's depth increases by one only when its tree is hung under another tree that is at least as big. So the group containing the element at least doubles in size at that moment. A group cannot double more than `lg n` times before it holds all `n` elements, so no element is ever more than `lg n` hops from its root.

Open the weighted mode and pick "The same chain". The identical sequence of unions that made a chain now makes a star.

CLRS keeps a **rank** instead of a size: an upper bound on the height of each tree. The idea is the same, and rank is easier to reason about in the proof. Size is simpler to code and just as good.

## Path compression

Weighted quick-union is already fast. One more idea makes it nearly constant: **while walking up in `find`, re-point every node on the path straight at the root.**

Once the root is known, go back over the same path and set each node's parent to it. Later finds from any of those nodes take a single hop. This costs nothing extra asymptotically, because it only re-walks the path `find` already walked.

Open the compression mode and pick "Climb and flatten". The first `find(7)` climbs three hops and flattens the path. The second takes one.

Path compression does not change `size[]`. After compression `size` still counts the elements in each tree, which is what weighting needs. (With ranks, the rank becomes only an upper bound on height, which is why CLRS call it a rank rather than a height.)

<iframe class="viz" src="/notes/viz/union-find-forest/walkthrough.html" title="union-find forest walkthrough" loading="lazy" allowfullscreen style="height:1120px"></iframe>

## Implementation

Weighted quick-union with path compression. Elements are `0` to `n - 1`. Java's version has no imports.

```java
final class UnionFind {
    private final int[] parent;
    private final int[] size;                           // size[r] is valid when r is a root
    private int sets;

    UnionFind(int n) {
        parent = new int[n];
        size = new int[n];
        sets = n;
        for (int i = 0; i < n; i++) { parent[i] = i; size[i] = 1; }
    }

    int find(int p) {
        int root = p;
        while (parent[root] != root) root = parent[root];   // pass 1: climb to the root
        while (parent[p] != root) {                          // pass 2: point the path at it
            int next = parent[p];
            parent[p] = root;
            p = next;
        }
        return root;
    }

    boolean connected(int p, int q) { return find(p) == find(q); }

    boolean union(int p, int q) {                       // false if they were already together
        int rp = find(p), rq = find(q);
        if (rp == rq) return false;
        if (size[rp] < size[rq]) { parent[rp] = rq; size[rq] += size[rp]; }
        else                     { parent[rq] = rp; size[rp] += size[rq]; }
        sets--;
        return true;
    }

    int count()       { return sets; }                  // number of groups
    int sizeOf(int p) { return size[find(p)]; }         // size of p's group
}
```

```python
class UnionFind:
    def __init__(self, n):
        self.parent = list(range(n))
        self.size = [1] * n                             # size[r] is valid when r is a root
        self.sets = n

    def find(self, p):
        root = p
        while self.parent[root] != root:                # pass 1: climb to the root
            root = self.parent[root]
        while self.parent[p] != root:                   # pass 2: point the path at it
            nxt = self.parent[p]
            self.parent[p] = root
            p = nxt
        return root

    def connected(self, p, q):
        return self.find(p) == self.find(q)

    def union(self, p, q):                              # False if they were already together
        rp, rq = self.find(p), self.find(q)
        if rp == rq:
            return False
        if self.size[rp] < self.size[rq]:
            self.parent[rp] = rq
            self.size[rq] += self.size[rp]
        else:
            self.parent[rq] = rp
            self.size[rp] += self.size[rq]
        self.sets -= 1
        return True

    def count(self):                                    # number of groups
        return self.sets

    def size_of(self, p):                               # size of p's group
        return self.size[self.find(p)]
```

`find` is iterative on purpose. The usual recursive form of path compression is shorter, but it recurses once per node on the path, which is a risk in Python for a long chain.

The patterns built on top of this class are on the [Union-Find](/notes/leetcode-patterns/union-find/) pattern page: counting components, the edge that closes a cycle, grids, arbitrary keys and weighted ratios.

## Why the cost is almost constant

There are three results, each one tighter than the last. Throughout, `m` is the number of operations and `n` the number of elements.

**Weighted union alone: `O(m log n)`.** Every tree has height at most `lg n`, as shown above, so each `find` costs at most that many hops.

**Path compression alone: better, but not linear.** It flattens the trees that finds touch, but nothing controls how unions link the trees. CLRS give the worst case as `Θ(n + f · (1 + log_{2 + f/n} n))` for `n` elements and `f` finds, a bound that still carries a logarithm: with about as many finds as elements it is on the order of `n log n`.

**Both together: `O(m α(n))`.** Here `α(n)` is the **inverse Ackermann function**. The Ackermann function `A_k(j)` grows faster than any tower of exponentials you could write down, so its inverse grows slower than anything you will meet. CLRS define `α(n)` as the lowest level `k` for which `A_k(1)` reaches `n`:

| `n` | `α(n)` |
|-----|--------|
| 0 to 2 | 0 |
| 3 | 1 |
| 4 to 7 | 2 |
| 8 to 2047 | 3 |
| 2048 to a number above 10⁸⁰ | 4 |

That last number, `A_4(1)`, is larger than the estimated count of atoms in the observable universe. So `α(n) ≤ 4` for every input that could ever exist, and the running time is as good as linear in the number of operations for all practical purposes. Mathematically it is slightly worse than linear, and that cannot be fixed: Sedgewick and Wayne note that no algorithm can guarantee constant amortised time per operation for this problem (in the cell-probe model of computation), so weighted quick-union with path compression is very close to the best possible. The full analysis is the longest section of the CLRS chapter, and is not needed to use the structure.

## Variations

- **Path halving.** A one-pass alternative to the two-pass `find`: as you climb, set `parent[p] = parent[parent[p]]` and then move up. It gives the same bound with a shorter loop.
- **Arbitrary keys.** Map names (strings, tuples, grid cells) to `0 … n - 1` with a hash map, or keep the parent in a hash map directly.
- **Extra data per group.** Store a value at each root, such as the group size, a minimum, or a sum. Combine the two values inside `union`.
- **Offline deletion.** The structure cannot split a group. If updates only delete edges and all of them are known in advance, start from the final graph and work backwards, turning deletions into unions. If insertions are mixed in, they become deletions in reverse, so use rollback union-find over edge lifetimes instead.

## Edge cases and pitfalls

- **Union of the same group.** No merge happens and it returns `false`, although its `find` calls may still shorten paths. That return value is how you detect that an edge closes a cycle, which is the core of Kruskal's algorithm.
- **No splitting or deleting.** If the problem needs a group to break apart, plain union-find is the wrong tool. Reversing time helps only when every update is a deletion.
- **`size` is valid only at roots.** Reading `size[p]` for a non-root gives a stale number. Go through `find` first, as `sizeOf` does.
- **Counting groups.** Decrement the counter only when a union actually merges two groups.
- **One-based input.** Many problems number elements from 1. Subtract one from each label. If you allocate `n + 1` slots instead, subtract one from `count()` for the unused element at index `0`.
- **Unweighted unions.** Skipping the size comparison is the most common shortcut and it is what causes the chain.
- **Recursive `find` in Python.** A deep tree can reach the recursion limit. Write it iteratively.

## Union-find or something else

| Need | Choice |
|------|--------|
| Undirected edges arrive over time, repeated "are they connected" queries | Union-find |
| Reachability in a directed graph | [BFS or DFS](/notes/leetcode-patterns/graph-bfs-and-dfs/), or [strongly connected components](/notes/leetcode-patterns/strongly-connected-components/) for mutual reachability |
| One static graph and a single connectivity question | [BFS or DFS](/notes/leetcode-patterns/graph-bfs-and-dfs/) |
| The path itself, or shortest distances | A traversal or [shortest-path algorithm](/notes/leetcode-patterns/graph-shortest-paths/) |
| Edges are removed as well as added | Deletions only: offline reversal. Mixed: rollback union-find or a dynamic connectivity structure |
| Minimum spanning tree | Union-find inside [Kruskal's algorithm](/notes/leetcode-patterns/minimum-spanning-trees/) |

## In interviews

| # | Problem | What it tests |
|---|---------|---------------|
| 547 | Number of Provinces | Counting groups after a series of unions |
| 684 | Redundant Connection | The first union that returns false closes a cycle |
| 990 | Satisfiability of Equality Equations | Union every `==`, then check every `!=` |
| 721 | Accounts Merge | Union by shared email, then group by root |
| 1319 | Number of Operations to Make Network Connected | Components minus one, plus counting spare cables |

A longer progression is on the [Union-Find](/notes/leetcode-patterns/union-find/) pattern page.

## Key takeaways

- Each group is a tree of parent pointers, and the root names the group.
- Quick-find makes `find` constant-time but `union` linear. Quick-union links two roots in constant time once they are known, but a chain makes both `find` and `union` linear in the worst case.
- Hanging the smaller tree under the larger keeps every tree at most `lg n` tall.
- Path compression flattens the path each `find` walks, at no extra asymptotic cost.
- Both together give `O(α(n))` per operation, which is at most 4 for any realistic input. It is almost, but not exactly, constant.

## References

- Sedgewick and Wayne, *Algorithms*, 4th ed.: the union-find problem and API, pp. 216–221; quick-find, pp. 222–223; quick-union, pp. 224–227; weighted quick-union and its depth bound, pp. 228–230; path compression and the optimality discussion, p. 231.
- CLRS, *Introduction to Algorithms*, 4th ed.: disjoint-set operations, pp. 520–523; the linked-list representation, pp. 523–526; disjoint-set forests, union by rank and path compression, pp. 527–530 (the `O(m α(n))` bound is stated on p. 530); the definition of `α` and the analysis, pp. 531–540.
- Skiena, *The Algorithm Design Manual*: the union-find data structure, pp. 250–252.
