---
title: Graph Shortest Paths — Reference
description: Choose BFS, 0-1 BFS, Dijkstra, Bellman-Ford or Floyd-Warshall from the edge weights and query shape.
sidebar:
  order: 21
---

This is a reference page within the existing Graphs pattern, not an additional problem-solving pattern. Start with [graph representation, BFS and Dijkstra](/notes/leetcode-patterns/graph-bfs-and-dfs/). A shortest path minimises the **sum of edge weights**; BFS minimises the number of edges only when each edge has equal cost.

## Revision: choose from the input contract

| Weights and query | Algorithm | Time | Avoid when |
|-------------------|-----------|------|------------|
| All edges cost 1; one or several sources | [BFS](/notes/leetcode-patterns/graph-bfs-and-dfs/#java-implementation-bfs-distances) or [multi-source BFS](/notes/leetcode-patterns/graph-bfs-and-dfs/#multi-source-bfs) | O(V+E) | Edges have unequal costs. |
| Every weight is 0 or 1 | 0-1 BFS | O(V+E) | Any weight falls outside `{0,1}`. |
| Non-negative weights; one source | [Dijkstra](/notes/leetcode-patterns/graph-bfs-and-dfs/#dijkstra-derive-the-weighted-shortest-path) | O((V+E) log V) on a simple graph | Any negative edge. |
| Negative edges; one source | Bellman-Ford | O(VE) | A reachable negative cycle makes finite shortest distances undefined. |
| Distances for every ordered pair; small V | Floyd-Warshall | O(V³) | V² memory or cubic time is too costly. |

An unreachable vertex has no path; keep an explicit infinity sentinel. For a **negative cycle reachable from the source**, repeatedly circling it can lower a path without bound. Bellman-Ford detects that condition. Floyd-Warshall detects a negative cycle anywhere in the graph when some diagonal distance becomes negative.

## 0-1 BFS

**Recognise:** every edge weight is exactly 0 or 1, such as a free move versus a paid move. **Avoid:** arbitrary non-negative weights call for Dijkstra; unit-only weights call for ordinary BFS. **Invariant:** after a relaxation, the deque keeps promising small tentative distances near its front. Put a zero-cost improvement at the front and a one-cost improvement at the back. A stale-entry check avoids processing a superseded distance.

**Derive it:** Dijkstra would repeatedly choose the smallest distance. Here a neighbour can have only the current distance or current distance plus one, so a deque maintains the needed order without a heap. On `0→1(1)`, `0→2(0)`, `2→1(0)`, node 1 first gets distance 1, then improves to 0 through node 2. The old entry for node 1 is stale. Final distances are `[0,0,0]`.

```java
// g.get(u) holds {neighbour, weight}, where weight is 0 or 1.
public static long[] zeroOneBfs(java.util.List<java.util.List<int[]>> g, int source) {
    for (var edges : g) for (int[] edge : edges)
        if (edge[1] != 0 && edge[1] != 1) throw new IllegalArgumentException("weight");
    long[] dist = new long[g.size()];
    java.util.Arrays.fill(dist, Long.MAX_VALUE);
    java.util.Deque<long[]> deque = new java.util.ArrayDeque<>();
    dist[source] = 0;
    deque.offerFirst(new long[] {0, source});
    while (!deque.isEmpty()) {
        long[] entry = deque.pollFirst();
        long distance = entry[0];
        int u = (int) entry[1];
        if (distance != dist[u]) continue;
        for (int[] edge : g.get(u)) {
            int v = edge[0], weight = edge[1];
            long candidate = distance + weight;
            if (candidate < dist[v]) {
                dist[v] = candidate;
                long[] next = {candidate, v};
                if (weight == 0) deque.offerFirst(next);
                else deque.offerLast(next);
            }
        }
    }
    return dist;
}
```

O(V+E) time and O(V+E) worst-case deque space with duplicate entries; unreachable values remain `Long.MAX_VALUE`. Validate weights, direction and source indices. **Practice by learning stage:** Fundamentals — Find if Path Exists in Graph (1971), first with unit-weight BFS; Intermediate — Minimum Cost to Make at Least One Valid Path in a Grid (1368); Advanced — Minimum Obstacle Removal to Reach Corner (2290). These stages are not official LeetCode difficulty labels.

## Bellman-Ford

**Recognise:** single-source weighted shortest paths with possible negative edges, or a need to detect a reachable negative cycle. **Avoid:** all non-negative weights usually favour Dijkstra; all-pairs queries on a small dense graph may favour Floyd-Warshall. **Invariant:** after pass `i`, every shortest walk using at most `i` edges has been considered. A simple shortest path has at most `V−1` edges unless a reachable negative cycle matters.

**Derive it:** start with source distance 0. Scan every edge and relax `dist[to]` from `dist[from] + weight`; repeat `V−1` times. Stop early if a pass changes nothing. One more pass detects an improvement caused by a reachable negative cycle. Example: `0→1(4)`, `0→2(5)`, `1→2(-3)` improves node 2 from 5 to 1 on a later relaxation; no further improvement remains. Add `2→1(1)` and the `1→2→1` cycle has total weight -2, so a finite shortest distance to those vertices does not exist.

```java
public static final class BellmanFordResult {
    public final long[] distance;
    public final boolean reachableNegativeCycle;
    BellmanFordResult(long[] distance, boolean cycle) {
        this.distance = distance;
        this.reachableNegativeCycle = cycle;
    }
}

// Each directed edge is {from, to, weight}. Integer edge weights are widened to long.
public static BellmanFordResult bellmanFord(int n, int[][] edges, int source) {
    long inf = Long.MAX_VALUE / 4;
    long[] dist = new long[n];
    java.util.Arrays.fill(dist, inf);
    dist[source] = 0;
    for (int pass = 1; pass < n; pass++) {
        boolean changed = false;
        for (int[] edge : edges) {
            int u = edge[0], v = edge[1];
            if (dist[u] == inf) continue;
            long candidate = dist[u] + edge[2];
            if (candidate < dist[v]) { dist[v] = candidate; changed = true; }
        }
        if (!changed) break;
    }
    boolean negativeCycle = false;
    for (int[] edge : edges) {
        int u = edge[0], v = edge[1];
        if (dist[u] != inf && dist[u] + edge[2] < dist[v]) negativeCycle = true;
    }
    return new BellmanFordResult(dist, negativeCycle);
}
```

O(VE) time and O(V) space. `inf` marks unreachable vertices; a negative cycle in a disconnected component is not reported from this source. The boolean reports that **some** reachable negative cycle exists. To know which individual destinations have undefined distances, continue from vertices improved on the extra pass and mark every vertex they can reach. Assume valid vertex indices and finite path sums within the sentinel range; otherwise use a larger numeric representation or explicit overflow checks. **LeetCode practice by learning stage:** Fundamentals — Network Delay Time (743), compare the relaxation model with Dijkstra on non-negative weights; Intermediate — Cheapest Flights Within K Stops (787), where a bounded number of passes controls the maximum edges. Direct negative-edge and negative-cycle cases are uncommon in LeetCode; practise those with the worked graph above rather than forcing an unrelated problem into this category.

## Floyd-Warshall

**Recognise:** many shortest-path queries between arbitrary pairs, with a small vertex count; negative edges are allowed if there is no relevant negative cycle. **Avoid:** a large sparse graph with only one or a few sources. **Invariant:** after iteration `k`, `dist[i][j]` is the best path whose intermediate vertices are drawn from `0..k`. Either the path avoids `k` or it joins the best `i→k` and `k→j` paths from the previous stage.

**Derive it:** set diagonal distances to 0, direct-edge distances to their minimum weight, and absent pairs to infinity. For each possible intermediate vertex `k`, improve every `(i,j)` through `k`. Example: `0→1(3)`, `1→2(-1)`, `0→2(5)` changes `dist[0][2]` from 5 to 2 when `k=1`. A negative diagonal after all iterations signals a negative cycle.

```java
// Each directed edge is {from, to, weight}; returns all-pairs distances.
public static long[][] floydWarshall(int n, int[][] edges) {
    long inf = Long.MAX_VALUE / 4;
    long[][] dist = new long[n][n];
    for (int i = 0; i < n; i++) {
        java.util.Arrays.fill(dist[i], inf);
        dist[i][i] = 0;
    }
    for (int[] edge : edges) {
        int u = edge[0], v = edge[1];
        dist[u][v] = Math.min(dist[u][v], (long) edge[2]);
    }
    for (int k = 0; k < n; k++) {
        for (int i = 0; i < n; i++) {
            if (dist[i][k] == inf) continue;
            for (int j = 0; j < n; j++) {
                if (dist[k][j] == inf) continue;
                dist[i][j] = Math.min(dist[i][j], dist[i][k] + dist[k][j]);
            }
        }
    }
    return dist;
}
```

O(V³) time and O(V²) space. Test `dist[i][i] < 0` for a negative cycle. If one exists, shortest distances involving paths through it are undefined; the method leaves detection to the caller. Multiple edges take their minimum. The same finite-sum assumption as Bellman-Ford applies. **Practice by learning stage:** Fundamentals — Find the City With the Smallest Number of Neighbors at a Threshold Distance (1334); Intermediate — Minimum Cost to Convert String I (2976); Advanced — Design Graph With Shortest Path Calculator (2642).

## Interview checklist

1. Is the graph directed? Does the input encode both directions for an undirected edge?
2. Are all weights 1, all weights 0/1, non-negative, or possibly negative?
3. One source, many sources to the nearest source, or all ordered pairs?
4. Does the answer need only distance, or also a path? Keep a predecessor array when reconstructing one path.
5. How will unreachable nodes and negative cycles be reported? Choose sentinels and return shapes before coding.
