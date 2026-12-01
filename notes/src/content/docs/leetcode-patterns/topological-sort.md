---
title: Topological Sort
description: Ordering directed dependencies with Kahn's algorithm, in-degrees and cycle detection, with an interactive trace and Java and Python.
sidebar:
  order: 14
---

Order the vertices of a directed acyclic graph so every edge points forward. Kahn's algorithm repeatedly emits a vertex with no remaining incoming edges.

This page covers dependency resolution with Kahn's algorithm and DFS finishing order. Start at [Graph Fundamentals](/notes/leetcode-patterns/graph-bfs-and-dfs/#graph-fundamentals) if edge direction or representation is unclear.

## Revision

| Recall | Check |
|--------|-------|
| Recognise | Directed prerequisites or a valid dependency order |
| Avoid when | The relation is undirected, or the task asks for shortest paths rather than ordering. |
| Template | Compute indegrees; queue zeros; emit and decrement. |
| Cost | O(V+E) / O(V) |
| Pitfall | An empty order can also come from an empty graph. |

## Learning

:::note[Correctness invariant]
The in-degree of a vertex counts incoming edges from vertices not yet emitted. A vertex with in-degree zero can safely be emitted next.
:::

## When to recognise it

- Prerequisites, build order, or task dependencies.
- You need to detect whether the dependencies contain a cycle.
- A valid ordering is requested ("can all courses be finished?").

### Why the algorithm follows

Count incoming edges. A zero-indegree vertex has no unmet prerequisite, so emit it and decrement its outgoing neighbours. Leftover vertices imply a cycle.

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

### Python equivalent

```python
from collections import deque

def topo(graph):
    degree = [0] * len(graph)
    for edges in graph:
        for v in edges:
            degree[v] += 1
    queue = deque(v for v, d in enumerate(degree) if d == 0)
    order = []
    while queue:
        u = queue.popleft()
        order.append(u)
        for v in graph[u]:
            degree[v] -= 1
            if degree[v] == 0:
                queue.append(v)
    return order if len(order) == len(graph) else []
```

## Complexity

O(V + E) time and O(V) extra space.

## Edge cases and pitfalls

- A cycle returns an empty array, and so does an empty graph. Tell them apart with the vertex count.
- The ordering need not be unique.

## DFS-based topological sort

Use this when DFS is already part of the solution or you need to reason about back edges. A vertex becomes **finished** only after all outgoing neighbours finish, so reverse finish order places every prerequisite before its dependent vertex. Mark vertices `0` unseen, `1` active, `2` finished. An edge to an active vertex proves a cycle; an edge to a finished vertex is harmless. Do not apply either topological method to an undirected graph or to a directed graph containing a cycle.

For edges `0→2`, `1→2`, DFS may finish `2`, then `0`, then `1`; reversing gives `[1,0,2]`. On `0→1→0`, the second edge reaches an active vertex, so no order exists.

```java
public static int[] topoDfs(java.util.List<java.util.List<Integer>> g) {
    int[] state = new int[g.size()], order = new int[g.size()];
    int[] next = {g.size() - 1};
    for (int u = 0; u < g.size(); u++) {
        if (state[u] == 0 && !finish(u, g, state, order, next)) return new int[0];
    }
    return order;
}

private static boolean finish(int u, java.util.List<java.util.List<Integer>> g,
                              int[] state, int[] order, int[] next) {
    state[u] = 1;
    for (int v : g.get(u)) {
        if (state[v] == 1) return false;
        if (state[v] == 0 && !finish(v, g, state, order, next)) return false;
    }
    state[u] = 2;
    order[next[0]--] = u;
    return true;
}
```

### Python equivalent

```python
def topo_dfs(graph):
    state = [0] * len(graph)  # 0 unseen, 1 active, 2 finished
    order = []

    def finish(u):
        state[u] = 1
        for v in graph[u]:
            if state[v] == 1 or (state[v] == 0 and not finish(v)):
                return False
        state[u] = 2
        order.append(u)
        return True

    for u in range(len(graph)):
        if state[u] == 0 and not finish(u):
            return []
    order.reverse()
    return order
```

O(V+E) time, O(V) state/order plus O(V) worst-case recursion stack. A long dependency chain can overflow Java's call stack; use Kahn's queue when input depth is large. As with Kahn, an empty result is ambiguous for an empty graph versus a cycle unless the caller knows `V`.

| Need | Kahn | DFS finish order |
|------|------|------------------|
| Resolve tasks as prerequisites become ready | Natural queue model | Requires finishing full DFS branches first. |
| Detect cycle | Fewer than V vertices emitted | Edge to an active vertex. |
| Avoid deep recursion | Iterative by default | Requires explicit frames or another method. |

Both produce a valid order, not necessarily the same one. A directed dependency `prerequisite→course` must point the same way in the adjacency list for either implementation; reversing that edge reverses the meaning of the result.

## LeetCode connections

These stages describe a learning progression, not LeetCode’s official difficulty.

### Fundamentals

- Course Schedule (207)

### Intermediate

- Course Schedule II (210)

### Advanced

- Alien Dictionary (269)
