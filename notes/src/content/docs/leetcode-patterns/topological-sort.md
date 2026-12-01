---
title: Topological Sort
description: Ordering directed dependencies with Kahn's algorithm, in-degrees and cycle detection, with an interactive trace and Java.
sidebar:
  order: 14
---

Order the vertices of a directed acyclic graph so every edge points forward. Kahn's algorithm repeatedly emits a vertex with no remaining incoming edges.

:::note[Correctness invariant]
The in-degree of a vertex counts incoming edges from vertices not yet emitted. A vertex with in-degree zero can safely be emitted next.
:::

## When to recognise it

- Prerequisites, build order, or task dependencies.
- You need to detect whether the dependencies contain a cycle.
- A valid ordering is requested ("can all courses be finished?").

## Worked example

Edges `0→2` and `1→2`. Vertices 0 and 1 start with in-degree 0, so emit them in either order. That drops vertex 2 to in-degree 0, so emit it last: `0, 1, 2` or `1, 0, 2`.

## Interactive visualisation

Watch Kahn's algorithm peel a dependency graph. Nodes with no unfinished prerequisites go into the queue, each one taken off the queue lowers the in-degree of the nodes it points to, and the output is a valid order. A graph with a cycle leaves nodes behind. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/topological-sort/walkthrough.html" title="topological sort walkthrough" loading="lazy" allowfullscreen style="height:760px"></iframe>

## Java implementation

```java
public static int[] topo(java.util.List<java.util.List<Integer>> g) {
    int n = g.size(), i = 0;
    int[] degree = new int[n], out = new int[n];
    for (var edges : g) for (int v : edges) degree[v]++;
    java.util.Deque<Integer> q = new java.util.ArrayDeque<>();
    for (int v = 0; v < n; v++) if (degree[v] == 0) q.offer(v);
    while (!q.isEmpty()) {
        int u = q.poll();
        out[i++] = u;
        for (int v : g.get(u)) if (--degree[v] == 0) q.offer(v);
    }
    return i == n ? out : new int[0];
}
```

## Complexity

O(V + E) time and O(V) extra space.

## Edge cases and pitfalls

- A cycle returns an empty array, and so does an empty graph. Tell them apart with the vertex count.
- The ordering need not be unique.

## LeetCode connections

- Course Schedule (207)
- Course Schedule II (210)
- Alien Dictionary (269)
