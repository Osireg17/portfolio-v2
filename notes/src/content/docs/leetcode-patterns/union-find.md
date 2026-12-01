---
title: Union-Find (Disjoint Sets)
description: Incremental connectivity, redundant edges and merging components with union by size and path halving, with an interactive trace and Java.
sidebar:
  order: 15
---

Track which items belong to the same group while groups merge over time. Each group is a tree, and `find` returns the group's root.

:::note[Correctness invariant]
Each component is represented by a rooted parent forest. Union links roots only, and path compression preserves component membership.
:::

## When to recognise it

- Connectivity that grows as edges arrive.
- Detecting a redundant edge that closes a cycle in an undirected graph.
- Merging groups, such as accounts, provinces or Kruskal's minimum spanning tree.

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

## Complexity

O(n) initialisation and space. Each operation is amortised O(α(n)) with path compression and union by size, where α is the inverse Ackermann function, effectively a small constant.

## Edge cases and pitfalls

- Repeated unions and isolated vertices.
- It does not support arbitrary edge deletion, and it is not for directed reachability.

## LeetCode connections

- Redundant Connection (684)
- Accounts Merge (721)
- Number of Provinces (547)
- Kruskal's minimum spanning tree
