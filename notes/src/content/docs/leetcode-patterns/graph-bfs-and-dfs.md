---
title: Graph BFS and DFS
description: Reachability, connected components, unweighted shortest paths and grids with breadth-first and depth-first traversal, with an interactive trace and Java.
sidebar:
  order: 13
---

Both traversals visit every reachable vertex once. BFS goes level by level, so it finds shortest paths in unweighted graphs. DFS goes as deep as it can first, which suits reachability and exploring everything.

:::note[Correctness invariant]
BFS discovers vertices in non-decreasing distance from the source. Mark a vertex when you enqueue it, not when you dequeue it, to prevent duplicate work. DFS explores each reachable vertex and its outgoing edges.
:::

## When to recognise it

- Reachability and connected components.
- The fewest steps in an unweighted graph or on a grid (BFS).
- Flood fill and "explore everything from here" problems (DFS).

## Worked example

Edges `0→1`, `0→2`, `1→3` from source 0. BFS distances are `[0, 1, 1, 2]`: vertices 1 and 2 are one step away, and vertex 3 is two steps away through 1.

## Interactive visualisation

Watch a graph being explored. BFS keeps a queue and discovers nodes in order of distance, labelling each with its distance. DFS keeps a stack and goes deep first. Bold arrows mark the edge each node was discovered by. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/graph-bfs-and-dfs/walkthrough.html" title="graph bfs and dfs walkthrough" loading="lazy" allowfullscreen style="height:760px"></iframe>

## Java implementation: BFS distances

```java
public static int[] distances(java.util.List<java.util.List<Integer>> g, int s) {
    int[] d = new int[g.size()];
    java.util.Arrays.fill(d, -1);
    java.util.Deque<Integer> q = new java.util.ArrayDeque<>();
    d[s] = 0;
    q.offer(s);
    while (!q.isEmpty()) {
        int u = q.poll();
        for (int v : g.get(u)) {
            if (d[v] == -1) {
                d[v] = d[u] + 1;
                q.offer(v);
            }
        }
    }
    return d;
}
```

## Complexity

O(V + E) time and O(V) space with adjacency lists. Assumes valid source and vertex indices.

## Edge cases and pitfalls

- Disconnected graphs, cycles and self-loops.
- BFS does not solve arbitrary weighted shortest paths.

## Java implementation: DFS reachability

```java
public static boolean[] reachable(java.util.List<java.util.List<Integer>> g, int s) {
    boolean[] seen = new boolean[g.size()];
    java.util.Deque<Integer> stack = new java.util.ArrayDeque<>();
    seen[s] = true;
    stack.push(s);
    while (!stack.isEmpty()) {
        int u = stack.pop();
        for (int v : g.get(u)) {
            if (!seen[v]) {
                seen[v] = true;
                stack.push(v);
            }
        }
    }
    return seen;
}
```

O(V + E) time and O(V) space. This stack traversal answers reachability. Use recursive DFS, or explicit iterator frames, when you need exact DFS finishing times.

## LeetCode connections

- Number of Islands (200)
- Clone Graph (133)
- Rotting Oranges (994)
- Word Ladder (127)
