---
title: Graph BFS, DFS and Dijkstra
description: Reachability, unweighted and non-negative weighted shortest paths with interactive traces and Java and Python.
sidebar:
  order: 13
---

BFS and DFS visit reachable vertices. BFS goes level by level and finds unweighted shortest paths. DFS explores reachability. Dijkstra finds shortest paths when edge weights are non-negative.

**Graph path:** start with the [representation and traversal below](#graph-fundamentals), then use [Topological Sort](/notes/leetcode-patterns/topological-sort/) for directed dependencies, [Union-Find](/notes/leetcode-patterns/union-find/) for incremental undirected connectivity, [Shortest Paths](/notes/leetcode-patterns/graph-shortest-paths/) for other edge weights, and [Graph Connectivity Reference](/notes/leetcode-patterns/graph-connectivity-reference/) for spanning trees, bipartiteness, SCCs and critical edges.

## Revision

| Recall | Check |
|--------|-------|
| Recognise | Reachability, components, or shortest paths in an unweighted or non-negative weighted graph |
| Avoid when | Negative edge weights invalidate Dijkstra; DFS does not guarantee shortest paths. |
| Template | BFS queue for unit weights; DFS stack for reachability; Dijkstra min-heap for non-negative weights. |
| Cost | BFS/DFS O(V+E); Dijkstra O((V+E) log V) for simple graphs |
| Pitfall | Choose a weighted shortest-path algorithm when edge costs differ. |

## Learning

## Graph fundamentals

| Model | Store | When useful | Cost |
|-------|-------|-------------|------|
| Adjacency list | `g[u]` contains neighbours, or `(neighbour, weight)` pairs | Sparse graphs and traversal | O(V+E) space; scan neighbours in O(degree). |
| Adjacency matrix | `matrix[u][v]` records an edge or weight | Dense graphs or repeated edge-existence checks | O(V²) space; O(1) edge lookup, O(V) neighbour scan. |
| Edge list | `(from, to, weight)` triples | Bellman-Ford and Kruskal | O(E) storage; a full edge scan is O(E). |

For an undirected edge `u–v`, add both `u→v` and `v→u` to an adjacency list; a directed edge adds only the stated direction. Keep direction when solving prerequisites or SCCs. Weighted edges carry a cost; unweighted BFS treats every edge as cost 1. A zero-weight edge is **not** a unit-weight edge. Vertex labels often need mapping to `0..V-1` before using arrays.

```java
// Vertices are 0..n-1; each edge is {from, to}.
public static java.util.List<java.util.List<Integer>> adjacencyList(
        int n, int[][] edges, boolean directed) {
    var g = new java.util.ArrayList<java.util.List<Integer>>();
    for (int i = 0; i < n; i++) g.add(new java.util.ArrayList<>());
    for (int[] edge : edges) {
        g.get(edge[0]).add(edge[1]);
        if (!directed) g.get(edge[1]).add(edge[0]);
    }
    return g;
}
```

### Python equivalent

```python
def adjacency_list(n, edges, directed):
    graph = [[] for _ in range(n)]
    for u, v in edges:
        graph[u].append(v)
        if not directed:
            graph[v].append(u)
    return graph
```

Example: undirected edges `0–1, 1–2` give `[[1], [0,2], [1]]`; directed edges give `[[1], [2], []]`. This builder takes O(V+E) time and space. A self-loop adds two entries when treated as undirected, and parallel edges remain parallel; decide whether the problem permits them. For matrix storage, initialise absent edges explicitly so a zero weight is not mistaken for no edge.

```java
// Each edge is {from, to, weight}. Long.MAX_VALUE means no edge.
public static long[][] adjacencyMatrix(int n, int[][] edges, boolean directed) {
    long[][] matrix = new long[n][n];
    for (int u = 0; u < n; u++) {
        java.util.Arrays.fill(matrix[u], Long.MAX_VALUE);
    }
    for (int[] edge : edges) {
        int u = edge[0], v = edge[1], weight = edge[2];
        matrix[u][v] = Math.min(matrix[u][v], (long) weight);
        if (!directed) matrix[v][u] = Math.min(matrix[v][u], (long) weight);
    }
    return matrix;
}
```

### Python equivalent

```python
def adjacency_matrix(n, edges, directed):
    matrix = [[float('inf')] * n for _ in range(n)]
    for u, v, weight in edges:
        matrix[u][v] = min(matrix[u][v], weight)
        if not directed:
            matrix[v][u] = min(matrix[v][u], weight)
    return matrix
```

This matrix builder takes O(V²+E) time and O(V²) space. It preserves the cheapest parallel edge and distinguishes a zero-weight edge from no edge. Its diagonal is absent unless there is a self-loop; shortest-path initialisation sets `dist[u][u] = 0` separately to represent the empty path.

:::note[Correctness invariant]
BFS discovers vertices in non-decreasing unweighted distance from the source. Mark a vertex when you enqueue it to prevent duplicate work. DFS explores each reachable vertex and its outgoing edges. Dijkstra settles the smallest tentative distance; non-negative edges make later improvements to that settled distance impossible.
:::

## When to recognise it

- Reachability and connected components.
- The fewest steps in an unweighted graph or on a grid (BFS).
- Flood fill and "explore everything from here" problems (DFS).
- Shortest paths with non-negative, differing edge weights (Dijkstra).

### Why the algorithm follows

Build the adjacency list and choose a frontier: a queue processes unweighted distance layers, a stack explores reachability. Mark on discovery so each vertex joins once.

## Worked example

Undirected edges `0–1`, `0–2`, `1–3` from source 0. BFS distances are `[0, 1, 1, 2]`: vertices 1 and 2 are one step away, and vertex 3 is two steps away through 1.

## Interactive visualisation

Watch BFS, DFS and Dijkstra on a graph. Dijkstra's weighted mode shows tentative distances, heap entries and relaxation, including stale entries. Pause, step, switch between Java and Python, or edit the input.

<iframe class="viz" src="/notes/viz/graph-bfs-and-dfs/walkthrough.html" title="graph BFS, DFS and Dijkstra walkthrough" loading="lazy" allowfullscreen style="height:760px"></iframe>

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

### Python equivalent

```python
from collections import deque

def distances(graph, source):
    dist = [-1] * len(graph)
    dist[source] = 0
    queue = deque([source])
    while queue:
        u = queue.popleft()
        for v in graph[u]:
            if dist[v] == -1:
                dist[v] = dist[u] + 1
                queue.append(v)
    return dist
```

## Complexity

O(V + E) time and O(V) space with adjacency lists. Assumes valid source and vertex indices.

## Edge cases and pitfalls

- Disconnected graphs, cycles and self-loops.
- BFS does not solve arbitrary weighted shortest paths.
- For unit weights, prefer BFS over Dijkstra. Dijkstra requires non-negative weights; a negative edge invalidates its settled-distance proof.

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

### Python equivalent

```python
def reachable(graph, source):
    seen = [False] * len(graph)
    seen[source] = True
    stack = [source]
    while stack:
        u = stack.pop()
        for v in graph[u]:
            if not seen[v]:
                seen[v] = True
                stack.append(v)
    return seen
```

O(V + E) time and O(V) space. This stack traversal answers reachability. Use recursive DFS, or explicit iterator frames, when you need exact DFS finishing times.

## Components, cycles and grids

**Connected components:** in an undirected graph, start a BFS/DFS at each unvisited vertex. Every traversal marks exactly one component; isolated vertices count. For example, edges `0–1, 1–2, 3–4` on six vertices yield components `{0,1,2}`, `{3,4}`, `{5}`. Do not use one traversal when the input may be disconnected.

For repeated online edge additions and connectivity queries, [Union-Find](/notes/leetcode-patterns/union-find/) avoids traversing the fixed graph again after every insertion. For directed graphs, this routine does not compute strongly connected components; use [Kosaraju or Tarjan](/notes/leetcode-patterns/graph-connectivity-reference/#strongly-connected-components).

```java
public static int componentCount(java.util.List<java.util.List<Integer>> g) {
    boolean[] seen = new boolean[g.size()];
    int count = 0;
    for (int start = 0; start < g.size(); start++) {
        if (seen[start]) continue;
        count++;
        java.util.Deque<Integer> stack = new java.util.ArrayDeque<>();
        stack.push(start);
        seen[start] = true;
        while (!stack.isEmpty()) {
            for (int v : g.get(stack.pop())) {
                if (!seen[v]) { seen[v] = true; stack.push(v); }
            }
        }
    }
    return count;
}
```

### Python equivalent

```python
def component_count(graph):
    seen = [False] * len(graph)
    count = 0
    for start in range(len(graph)):
        if seen[start]:
            continue
        count += 1
        stack = [start]
        seen[start] = True
        while stack:
            for v in graph[stack.pop()]:
                if not seen[v]:
                    seen[v] = True
                    stack.append(v)
    return count
```

**Cycle detection:** in a simple undirected graph, a visited neighbour other than the parent closes a cycle. In a directed graph, track three states: unvisited, active in the current DFS stack, and finished. An edge to an active vertex is a directed cycle; an edge to a finished vertex is not. Kahn's algorithm also detects directed cycles when it cannot emit all vertices. Union-Find detects an undirected cycle as edges arrive but does not recover a path. For parallel undirected edges, track edge IDs instead of just a parent vertex.

See the complete [directed DFS cycle check](/notes/leetcode-patterns/topological-sort/#dfs-based-topological-sort) and the [Union-Find edge-stream check](/notes/leetcode-patterns/union-find/#connectivity-and-undirected-cycle-detection) when those models match the input.

```java
// Simple undirected graph; parallel edges require edge IDs.
public static boolean hasUndirectedCycle(java.util.List<java.util.List<Integer>> g) {
    boolean[] seen = new boolean[g.size()];
    for (int start = 0; start < g.size(); start++) {
        if (seen[start]) continue;
        java.util.Deque<int[]> stack = new java.util.ArrayDeque<>();
        stack.push(new int[] {start, -1});
        seen[start] = true;
        while (!stack.isEmpty()) {
            int[] frame = stack.pop();
            int u = frame[0], parent = frame[1];
            for (int v : g.get(u)) {
                if (v == parent) continue;
                if (seen[v]) return true;
                seen[v] = true;
                stack.push(new int[] {v, u});
            }
        }
    }
    return false;
}
```

### Python equivalent

```python
def has_undirected_cycle(graph):
    seen = [False] * len(graph)
    for start in range(len(graph)):
        if seen[start]:
            continue
        stack = [(start, -1)]
        seen[start] = True
        while stack:
            u, parent = stack.pop()
            for v in graph[u]:
                if v == parent:
                    continue
                if seen[v]:
                    return True
                seen[v] = True
                stack.append((v, u))
    return False
```

**Grid traversal:** treat each valid cell as a vertex and its allowed moves as edges. A grid of `R×C` cells has at most `4RC` orthogonal edges, so traversal is O(RC). For Number of Islands, start from every unvisited land cell and mark its whole island. Check bounds before reading neighbours; decide whether diagonal moves count, and whether mutating the grid is permitted. Use an explicit stack on large grids to avoid recursion depth limits.

```java
public static int numIslands(char[][] grid) {
    int rows = grid.length;
    if (rows == 0) return 0;
    int cols = grid[0].length, count = 0;
    boolean[][] seen = new boolean[rows][cols];
    int[][] moves = {{1,0},{-1,0},{0,1},{0,-1}};
    for (int r = 0; r < rows; r++) for (int c = 0; c < cols; c++) {
        if (grid[r][c] != '1' || seen[r][c]) continue;
        count++;
        java.util.Deque<int[]> stack = new java.util.ArrayDeque<>();
        stack.push(new int[] {r, c});
        seen[r][c] = true;
        while (!stack.isEmpty()) {
            int[] cell = stack.pop();
            for (int[] move : moves) {
                int nr = cell[0] + move[0], nc = cell[1] + move[1];
                if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
                if (grid[nr][nc] == '1' && !seen[nr][nc]) {
                    seen[nr][nc] = true;
                    stack.push(new int[] {nr, nc});
                }
            }
        }
    }
    return count;
}
```

### Python equivalent

```python
def num_islands(grid):
    if not grid:
        return 0
    rows, cols = len(grid), len(grid[0])
    seen = [[False] * cols for _ in range(rows)]
    count = 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] != '1' or seen[r][c]:
                continue
            count += 1
            stack = [(r, c)]
            seen[r][c] = True
            while stack:
                row, col = stack.pop()
                for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nr, nc = row + dr, col + dc
                    if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == '1' and not seen[nr][nc]:
                        seen[nr][nc] = True
                        stack.append((nr, nc))
    return count
```

The grid code assumes rectangular rows. All three routines above use O(V+E) time and O(V) extra space for graph traversal; the grid version uses O(RC) time and space.

## Multi-source BFS

Use it when every vertex needs its distance to the **nearest** of several starts: rotting oranges, distance to a gate, or distance to land. Seed one queue with all sources at distance 0, then perform ordinary BFS. The invariant is that the queue processes vertices by distance from the closest source. Do not run one BFS per source unless the task needs a separate answer for each source; that can multiply the cost by the number of sources.

Example: path `0–1–2–3–4` with sources `{0,4}` yields distances `[0,1,2,1,0]`. No sources leaves all distances `-1`; unreachable vertices also stay `-1`. Duplicate sources should be enqueued once.

```java
public static int[] multiSourceDistances(java.util.List<java.util.List<Integer>> g,
                                         int[] sources) {
    int[] dist = new int[g.size()];
    java.util.Arrays.fill(dist, -1);
    java.util.Deque<Integer> queue = new java.util.ArrayDeque<>();
    for (int source : sources) {
        if (dist[source] == 0) continue;
        dist[source] = 0;
        queue.offer(source);
    }
    while (!queue.isEmpty()) {
        int u = queue.poll();
        for (int v : g.get(u)) if (dist[v] == -1) {
            dist[v] = dist[u] + 1;
            queue.offer(v);
        }
    }
    return dist;
}
```

### Python equivalent

```python
from collections import deque

def multi_source_distances(graph, sources):
    dist = [-1] * len(graph)
    queue = deque()
    for source in sources:
        if dist[source] == 0:
            continue
        dist[source] = 0
        queue.append(source)
    while queue:
        u = queue.popleft()
        for v in graph[u]:
            if dist[v] == -1:
                dist[v] = dist[u] + 1
                queue.append(v)
    return dist
```

O(V+E) time and O(V) extra space. It assumes valid source indices and equal edge cost. For 0/1 weights, use [0-1 BFS](/notes/leetcode-patterns/graph-shortest-paths/#0-1-bfs) instead.

## Dijkstra: derive the weighted shortest path

Let `dist[v]` be the best path to `v` found so far; initialise the source to 0 and all others to infinity. The smallest tentative distance can be settled because every extra edge has non-negative weight. For each outgoing edge `(v, w)`, try `dist[u] + w` and lower `dist[v]` if it improves. Java's priority queue has no decrease-key operation, so add a new pair and skip an old pair when its distance no longer matches `dist[u]`.

For five vertices with undirected edges `0–1:4`, `0–2:1`, `2–1:2`, `1–3:1`, source 0: first discover vertex 1 at 4, then reach vertex 2 at 1 and improve vertex 1 to 3. The old `(4,1)` heap entry becomes stale. Final distances are `[0,3,1,4,∞]`.

### Java implementation

```java
// g.get(u) holds {neighbour, non-negative weight} pairs.
public static long[] dijkstra(java.util.List<java.util.List<int[]>> g, int source) {
    for (var edges : g) for (int[] edge : edges)
        if (edge[1] < 0) throw new IllegalArgumentException("negative edge");
    long[] dist = new long[g.size()];
    java.util.Arrays.fill(dist, Long.MAX_VALUE);
    java.util.PriorityQueue<long[]> pq = new java.util.PriorityQueue<>(
        java.util.Comparator.comparingLong(entry -> entry[0]));
    dist[source] = 0;
    pq.offer(new long[] {0, source});
    while (!pq.isEmpty()) {
        long[] entry = pq.poll();
        long distance = entry[0];
        int u = (int) entry[1];
        if (distance != dist[u]) continue;
        for (int[] edge : g.get(u)) {
            int v = edge[0], weight = edge[1];
            if (distance > Long.MAX_VALUE - weight) continue;
            long candidate = distance + weight;
            if (candidate < dist[v]) {
                dist[v] = candidate;
                pq.offer(new long[] {candidate, v});
            }
        }
    }
    return dist; // Long.MAX_VALUE means unreachable.
}
```

### Python equivalent

```python
import heapq

def dijkstra(graph, source):
    # graph[u] holds (neighbour, non-negative weight) pairs.
    if any(weight < 0 for edges in graph for _, weight in edges):
        raise ValueError('negative edge')
    dist = [float('inf')] * len(graph)
    dist[source] = 0
    heap = [(0, source)]
    while heap:
        distance, u = heapq.heappop(heap)
        if distance != dist[u]:
            continue
        for v, weight in graph[u]:
            if weight < 0:
                raise ValueError('negative edge')
            candidate = distance + weight
            if candidate < dist[v]:
                dist[v] = candidate
                heapq.heappush(heap, (candidate, v))
    return dist  # infinity means unreachable.
```

With adjacency lists and a binary heap, time is O((V + E) log(V + E)) and space is O(V + E) because duplicate heap entries can remain until popped. For a simple graph, this time bound is O((V + E) log V). Zero-weight edges are valid. In disconnected graphs, unreachable distances stay at the sentinel. The Java version assumes valid vertex indices and uses `long` to avoid ordinary `int` path-sum overflow; its guard skips sums beyond `long` range.

### BFS vs DFS vs Dijkstra

| Goal | Choose | Why |
|------|--------|-----|
| Fewest edges or unit-weight distance | BFS | The queue visits distance layers in order. |
| Reachability, components, or exhaustive traversal | DFS or BFS | Either visits every reachable vertex. |
| Minimum total non-negative weight | Dijkstra | The heap settles the smallest tentative distance. |
| Negative weighted edges | Another shortest-path algorithm | Dijkstra's settlement invariant fails. |

## LeetCode connections

These stages describe a learning progression, not LeetCode’s official difficulty.

| Algorithm or task | Fundamentals | Intermediate | Advanced |
|-------------------|--------------|--------------|----------|
| BFS, unweighted paths | Find if Path Exists in Graph (1971) | Rotting Oranges (994) | Word Ladder (127) |
| DFS traversal and components | Flood Fill (733) | Number of Islands (200), Number of Provinces (547) | Longest Increasing Path in a Matrix (329), with memoisation |
| Cycle detection | Find if Path Exists in Graph (1971), traversal baseline | Redundant Connection (684), Course Schedule (207) for directed cycles | Redundant Connection II (685) |
| Grid traversal | Flood Fill (733) | Number of Islands (200) | Longest Increasing Path in a Matrix (329) |
| Multi-source BFS | 01 Matrix (542) | Rotting Oranges (994) | Escape the Spreading Fire (2258) |
| Dijkstra | Network Delay Time (743) | Path with Maximum Probability (1514), modified max-heap | Minimum Weighted Subgraph With the Required Paths (2203) |

### Fundamentals

- Find if Path Exists in Graph (1971)
- Flood Fill (733), grid DFS/BFS

### Intermediate

- Number of Islands (200)
- Clone Graph (133)
- Rotting Oranges (994)
- 01 Matrix (542), multi-source BFS

### Advanced

- Word Ladder (127)
- Network Delay Time (743), Dijkstra
