---
title: Union-Find (Disjoint Sets)
description: Incremental connectivity, redundant edges and merging components with union by size and path halving, with an interactive trace and Java and Python.
sidebar:
  order: 15
---

Track which items belong to the same group while groups merge over time. Each group is a tree, and `find` returns the group's root.

## Revision

| Recall | Check |
|--------|-------|
| Recognise | Connectivity under additions or merging equivalence classes |
| Avoid when | Edges can be removed, or directed reachability matters. |
| Template | Find both roots; if different, attach smaller to larger. |
| Cost | Amortised O(α(n)) / O(n) |
| Pitfall | Union roots, never arbitrary members. |

## Learning

:::note[Correctness invariant]
Each component is represented by a rooted parent forest. Union links roots only, and path compression preserves component membership.
:::

## When to recognise it

- Connectivity that grows as edges arrive.
- Detecting a redundant edge that closes a cycle in an undirected graph.
- Merging groups, such as accounts, provinces or Kruskal's minimum spanning tree.

### Why the algorithm follows

Represent each component by a root. Find roots before linking; union by size limits height and path compression shortens future finds.

## Worked example

`union(0, 1)` then `union(1, 2)` puts 0, 1 and 2 in one set, so `find(0) == find(2)`. Calling `union(0, 2)` now returns `false`, because they are already connected. That `false` is how you spot a redundant edge.

## Interactive visualisation

Watch sets merge. Each node starts as its own set, union attaches the smaller tree under the bigger one, and find flattens the path it walks (path halving). A union of two nodes that already share a root returns false, which is how a redundant edge shows up. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/union-find/walkthrough.html" title="union find walkthrough" loading="lazy" allowfullscreen style="height:760px"></iframe>

## Java implementation

```java
public static final class DSU {
    private final int[] parent, size;

    public DSU(int n) {
        parent = new int[n];
        size = new int[n];
        for (int i = 0; i < n; i++) { parent[i] = i; size[i] = 1; }
    }

    public int find(int x) {
        while (x != parent[x]) {
            parent[x] = parent[parent[x]];   // path halving
            x = parent[x];
        }
        return x;
    }

    public boolean union(int a, int b) {
        a = find(a);
        b = find(b);
        if (a == b) return false;
        if (size[a] < size[b]) { int t = a; a = b; b = t; }
        parent[b] = a;
        size[a] += size[b];
        return true;
    }
}
```

### Python equivalent

```python
class DSU:
    def __init__(self, n):
        self.parent = list(range(n))
        self.size = [1] * n

    def find(self, x):
        while x != self.parent[x]:
            self.parent[x] = self.parent[self.parent[x]]
            x = self.parent[x]
        return x

    def union(self, a, b):
        a, b = self.find(a), self.find(b)
        if a == b:
            return False
        if self.size[a] < self.size[b]:
            a, b = b, a
        self.parent[b] = a
        self.size[a] += self.size[b]
        return True
```

## Complexity

O(n) initialisation and space. Each operation is amortised O(α(n)) with path compression and union by size, where α is the inverse Ackermann function, effectively a small constant.

## Edge cases and pitfalls

- Repeated unions and isolated vertices.
- It does not support arbitrary edge deletion, and it is not for directed reachability.

## Connectivity and undirected cycle detection

For each incoming undirected edge `(u,v)`, first find both roots. If they match, the new edge closes a cycle; otherwise union the roots. Example: `0–1`, `1–2`, `0–2` makes the third edge redundant. This detects a cycle but does not return its actual path. Self-loops also count as cycles; parallel edges count as a two-edge cycle when the graph model permits them. The DSU above uses **union by size** and path halving. Union by rank is the same balancing idea but stores an upper bound on tree height and increments it only when equal ranks merge.

```java
public static boolean hasCycle(int n, int[][] undirectedEdges) {
    DSU dsu = new DSU(n);
    for (int[] edge : undirectedEdges) {
        if (!dsu.union(edge[0], edge[1])) return true;
    }
    return false;
}
```

### Python equivalent

```python
def has_cycle(n, undirected_edges):
    dsu = DSU(n)
    for u, v in undirected_edges:
        if not dsu.union(u, v):
            return True
    return False
```

O(V + E·α(V)) time and O(V) space, including DSU initialisation. Vertex indices must be valid. If edges are deleted or direction matters, this basic DSU is the wrong tool.

## DFS vs Union-Find

| Question | Choose | Why |
|----------|--------|-----|
| Is one vertex reachable from another in a fixed graph? | [BFS or DFS](/notes/leetcode-patterns/graph-bfs-and-dfs/) | A traversal directly explores the path. |
| Which components exist after a batch of edges? | Either | DFS scans adjacency lists; DSU merges edge endpoints. |
| Does each newly added undirected edge close a cycle? | Union-Find | Root equality answers after earlier unions. |
| Need an actual route or directed reachability? | BFS or DFS | DSU stores only component membership. |
| Need to remove edges online? | Neither basic method alone | Use a specialised dynamic-connectivity approach or recompute. |

Kruskal's algorithm sorts weighted edges and uses this same `union` result to accept only edges joining different components; see [Minimum Spanning Trees](/notes/leetcode-patterns/graph-connectivity-reference/#minimum-spanning-trees).

## LeetCode connections

These stages describe a learning progression, not LeetCode’s official difficulty.

### Fundamentals

- Number of Provinces (547)

### Intermediate

- Redundant Connection (684)
- Accounts Merge (721)

### Advanced

- Number of Islands II (305)

Kruskal's minimum spanning tree is another union-find application; it is an algorithm rather than a numbered LeetCode problem in this list.
