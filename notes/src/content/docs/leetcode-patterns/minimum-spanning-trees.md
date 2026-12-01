---
title: Minimum Spanning Trees
description: Connecting every vertex as cheaply as possible with Kruskal's and Prim's algorithms, the cut property, and when not to use a spanning tree, with an interactive trace, Java and Python.
sidebar:
  order: 18
---

A spanning tree of a connected, undirected graph uses `V - 1` edges to connect every vertex with no cycle. A minimum spanning tree (MST) is the spanning tree with the smallest total edge weight. Think of laying cable between towns: you want every town reachable, and you want the cheapest total length. Two classic greedy algorithms build it: Kruskal's sorts the edges and keeps the cheap ones that do not close a cycle, and Prim's grows one tree outward from a start vertex.

:::note[Correctness invariant]
Cut property: for any split of the vertices into two sides, the cheapest edge crossing the split belongs to some minimum spanning tree (to every one of them, if it is the unique cheapest). Both algorithms only ever add an edge that is the cheapest crossing some cut. Kruskal's cut separates one component from the rest, and Prim's separates the current tree from the unvisited vertices, so the partial result is always part of an MST.
:::

## When to recognise it

- "Connect all points / cities / computers at minimum total cost" with no requirement about the route between any two of them.
- "Remove as many edges as possible and keep the graph connected" (the complement of an MST-like structure).
- "What is the smallest maximum edge needed to connect everything?" The MST also minimises its largest edge (a minimax property).
- Weighted undirected graphs where every vertex must end up in one connected group.
- Problems that ask which edges are in every MST, in some MST, or in none (critical and pseudo-critical edges).

## When not to use it

- **You need the cheapest route between two specific vertices.** An MST does not give shortest paths: the cheapest tree can force a long detour between two vertices. Use [Shortest Paths](/notes/leetcode-patterns/graph-shortest-paths/).
- **The graph is directed.** Kruskal and Prim are for undirected graphs. The directed version (a minimum-cost arborescence) is a different, harder algorithm.
- **The graph is not connected.** You get a spanning forest, one tree per component. Count and handle the disconnected case explicitly.
- **You only need connectivity,** not cost. Use [Union-Find](/notes/leetcode-patterns/union-find/) or a traversal.
- **Weights are unit.** Any spanning tree has the same cost, so a traversal gives one.

## Kruskal or Prim?

| | Kruskal | Prim |
|---|---|---|
| Idea | Sort all edges, take each that joins two different components | Grow one tree, always adding the cheapest edge leaving it |
| Data structures | Sorted edge list plus [union-find](/notes/leetcode-patterns/union-find/) | Min-heap of candidate edges, or an array for dense graphs |
| Time | `O(E log E)` for the sort | `O(E log V)` with a heap, `O(V²)` with an array |
| Best for | Sparse graphs, when you already have an edge list | Dense graphs (the array version), when you have an adjacency list |
| Disconnected input | Finds a spanning forest naturally | Needs a loop over start vertices |
| Early stop | After `V - 1` edges | After `V` vertices |
| Variations | Critical edges, limits on edge weight, process by weight class | Complete graphs where the weight is computed from coordinates |

If you start from a list of edges, use Kruskal. If every pair of points is an edge (a complete graph from coordinates), Prim's `O(V²)` array version avoids building and sorting `V²` edges.

## How to derive it

1. **Vertices and weighted undirected edges.** For points in a plane, every pair is an edge with Manhattan or Euclidean distance as the weight.
2. **Decide the algorithm** from the table above.
3. **Kruskal:** sort edges by weight. Walk through them. If the two endpoints are in different components (`union` returns true), keep the edge and add its weight. Stop at `V - 1` edges.
4. **Prim:** start anywhere with cost 0. Pop the cheapest `(cost, vertex)`. If it is already in the tree, skip it. Otherwise add it, add its cost, and push its edges to vertices not yet in the tree.
5. **Check connectivity.** Fewer than `V - 1` edges taken (or fewer than `V` vertices) means the graph is disconnected, so no spanning tree exists.

## Worked example

Vertices `0` to `3` with edges `0-1:1`, `1-2:2`, `0-2:2`, `2-3:3`. Sorted by weight, Kruskal takes `0-1` (1), then `1-2` (2). It skips `0-2`, because 0 and 2 are already connected through 1, and takes `2-3` (3). Three edges for four vertices, total weight 6.

## Interactive visualisation

Watch both algorithms build the same tree. In Kruskal mode, the edges are sorted, and each step either accepts an edge (it joins two components) or rejects it (it would close a cycle). In Prim mode a single tree grows: each step takes the cheapest edge leaving it. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/minimum-spanning-trees/walkthrough.html" title="minimum spanning trees walkthrough" loading="lazy" allowfullscreen style="height:900px"></iframe>

The code below assumes `import java.util.*;` in Java and `import heapq` in Python. Java uses the `DSU` class from [Union-Find](/notes/leetcode-patterns/union-find/) and `record Edge(int to, int w) {}`. Python uses the `DSU` class from the same page and `INF = float("inf")`.

## Kruskal's algorithm

```java
static long kruskal(int n, int[][] edges) {          // edges: {u, v, w}; returns -1 if disconnected
    int[][] sorted = edges.clone();
    Arrays.sort(sorted, (a, b) -> Integer.compare(a[2], b[2]));
    DSU d = new DSU(n);
    long total = 0;
    int used = 0;
    for (int[] e : sorted) {
        if (d.union(e[0], e[1])) {                   // joins two different components: keep it
            total += e[2];
            if (++used == n - 1) break;
        }
    }
    return used == n - 1 ? total : -1;
}
```

```python
def kruskal(n, edges):                               # edges: (u, v, w); returns -1 if disconnected
    d = DSU(n)
    total = used = 0
    for u, v, w in sorted(edges, key=lambda e: e[2]):
        if d.union(u, v):                            # joins two different components: keep it
            total += w
            used += 1
            if used == n - 1:
                break
    return total if used == n - 1 else -1
```

`O(E log E)` time for the sort, then `O(E · α(V))` for the unions, and `O(V + E)` space. Use `Integer.compare`, not subtraction, in the Java comparator: `a[2] - b[2]` overflows for large weights.

To also return the chosen edges, add each kept edge to a list.

## Prim's algorithm with a heap

```java
static long prim(List<List<Edge>> g) {               // returns -1 if disconnected
    int n = g.size();
    boolean[] in = new boolean[n];
    PriorityQueue<int[]> pq = new PriorityQueue<>((a, b) -> Integer.compare(a[0], b[0]));
    pq.offer(new int[]{0, 0});                       // {cost to reach, vertex}
    long total = 0;
    int taken = 0;
    while (!pq.isEmpty() && taken < n) {
        int[] top = pq.poll();
        int u = top[1];
        if (in[u]) continue;                         // already in the tree via a cheaper edge
        in[u] = true;
        total += top[0];
        taken++;
        for (Edge e : g.get(u)) if (!in[e.to()]) pq.offer(new int[]{e.w(), e.to()});
    }
    return taken == n ? total : -1;
}
```

```python
def prim(g):                                         # g[u] = [(v, w), ...]; returns -1 if disconnected
    n = len(g)
    in_tree = [False] * n
    heap = [(0, 0)]                                  # (cost to reach, vertex)
    total = taken = 0
    while heap and taken < n:
        cost, u = heapq.heappop(heap)
        if in_tree[u]:
            continue                                 # already in the tree via a cheaper edge
        in_tree[u] = True
        total += cost
        taken += 1
        for v, w in g[u]:
            if not in_tree[v]:
                heapq.heappush(heap, (w, v))
    return total if taken == n else -1
```

`O(E log E)` time, which is `O(E log V)`, and `O(V + E)` space. It resembles Dijkstra, but the heap key is the single edge weight, not the distance from the source. Mixing the two up is the most common mistake: Prim pushes `w`, Dijkstra pushes `dist[u] + w`.

## Prim on a dense graph

When the graph is complete, as with points in a plane, skip the heap. Keep `best[v]`, the cheapest edge connecting `v` to the tree, and each round pick the unvisited vertex with the smallest `best`. This is `O(V²)` time with `O(V)` extra space, and it never builds an edge list.

```java
static final int INF = Integer.MAX_VALUE;

static long primDense(int[][] w) {                   // w[u][v] = weight, or INF if there is no edge
    int n = w.length;
    int[] best = new int[n];
    boolean[] in = new boolean[n];
    Arrays.fill(best, INF);
    best[0] = 0;
    long total = 0;
    for (int it = 0; it < n; it++) {
        int u = -1;
        for (int v = 0; v < n; v++) if (!in[v] && (u == -1 || best[v] < best[u])) u = v;
        if (best[u] == INF) return -1;               // the rest cannot be reached
        in[u] = true;
        total += best[u];
        for (int v = 0; v < n; v++) if (!in[v] && w[u][v] < best[v]) best[v] = w[u][v];
    }
    return total;
}
```

```python
def prim_dense(w):                                   # w[u][v] = weight, or INF if there is no edge
    n = len(w)
    best = [INF] * n
    best[0] = 0
    in_tree = [False] * n
    total = 0
    for _ in range(n):
        u = -1
        for v in range(n):
            if not in_tree[v] and (u == -1 or best[v] < best[u]):
                u = v
        if best[u] == INF:
            return -1                                # the rest cannot be reached
        in_tree[u] = True
        total += best[u]
        for v in range(n):
            if not in_tree[v] and w[u][v] < best[v]:
                best[v] = w[u][v]
    return total
```

For Min Cost to Connect All Points, fill `w[i][j]` with the Manhattan distance, or compute it inline instead of storing a matrix.

## Variations and properties

- **Maximum spanning tree.** Sort descending in Kruskal, or use a max-heap in Prim.
- **Minimax path.** The MST path between two vertices minimises the largest edge on a route between them. This is why Path With Minimum Effort can be solved with Kruskal-style unions in weight order until the start and end connect.
- **Uniqueness.** If all edge weights are distinct, the MST is unique. With ties, there can be several MSTs of the same total weight.
- **Critical edges.** An edge is in every MST ("critical") if the total weight rises when you exclude it. It is in some MST ("pseudo-critical") if forcing it in keeps the total unchanged. Run Kruskal once without it and once with it forced, and compare totals (Find Critical and Pseudo-Critical Edges in MST).
- **Free or pre-built edges.** Union the already-connected pairs first, then run Kruskal on the rest. Water Distribution models a well as an edge from a virtual vertex to each house.
- **Two edge types.** Remove Max Number of Edges unions the edges both users can use first, then each user's private edges, and counts the edges that are never needed.

## Complexity

Kruskal is `O(E log E)` time and `O(V + E)` space, dominated by the sort. Prim with a heap is `O(E log V)` time. Prim with an array is `O(V²)` time and `O(V)` extra space, which beats the heap when `E` is close to `V²`.

## Edge cases and pitfalls

- **Disconnected graph.** Fewer than `V - 1` edges means there is no spanning tree. Return -1 (or a forest) rather than a partial total.
- **A single vertex.** The tree has no edges and costs 0.
- **Comparator overflow.** Use `Integer.compare` or `Long.compare`, not subtraction, when weights can be large or negative.
- **Total cost overflow.** Sum into a `long` when there are many edges with large weights.
- **Prim versus Dijkstra.** Prim's heap key is the edge weight alone. If you copy Dijkstra's `dist[u] + w`, you compute shortest paths.
- **Parallel edges and self-loops.** Kruskal skips a self-loop automatically (its ends share a root). Keep the cheapest of parallel edges, which both algorithms do naturally.
- **Negative weights.** MST algorithms handle them. The cut property does not need non-negative weights, unlike Dijkstra.
- **Counting edges, not weight.** Some problems ask for the number of edges to remove. That is `E - (V - 1)` if the graph is connected.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 1584 | [Min Cost to Connect All Points](https://leetcode.com/problems/min-cost-to-connect-all-points/) | Medium | The textbook MST: Prim's dense version, or Kruskal over all pairs. |
| Fundamentals | 1135 | [Connecting Cities With Minimum Cost](https://leetcode.com/problems/connecting-cities-with-minimum-cost/) | Medium | Kruskal on an edge list, returning -1 if the graph is disconnected. |
| Intermediate | 1319 | [Number of Operations to Make Network Connected](https://leetcode.com/problems/number-of-operations-to-make-network-connected/) | Medium | Spare edges versus components: a spanning-forest argument with union-find. |
| Intermediate | 1631 | [Path With Minimum Effort](https://leetcode.com/problems/path-with-minimum-effort/) | Medium | The minimax property: union cell pairs in weight order until the corners connect. |
| Intermediate | 1168 | [Optimize Water Distribution in a Village](https://leetcode.com/problems/optimize-water-distribution-in-a-village/) | Hard | A virtual vertex for wells turns it into a plain MST. |
| Intermediate | 1579 | [Remove Max Number of Edges to Keep Graph Fully Traversable](https://leetcode.com/problems/remove-max-number-of-edges-to-keep-graph-fully-traversable/) | Hard | Two union-finds, taking shared edges first, and counting edges that join nothing. |
| Advanced | 1489 | [Find Critical and Pseudo-Critical Edges in Minimum Spanning Tree](https://leetcode.com/problems/find-critical-and-pseudo-critical-edges-in-minimum-spanning-tree/) | Hard | Compare the MST weight with each edge excluded and forced. |
| Advanced | 1697 | [Checking Existence of Edge Length Limited Paths](https://leetcode.com/problems/checking-existence-of-edge-length-limited-paths/) | Hard | Sort queries and edges together; union edges below each limit. |

Problems 1135 and 1168 are on LeetCode Premium.

## Key takeaways

- An MST connects every vertex at minimum total weight. It does not give shortest routes.
- Both algorithms are greedy and rest on the cut property.
- Kruskal: sort edges, keep each one that joins two components. Prim: grow one tree with a heap of candidate edges.
- Edge list and sparse graph, use Kruskal. Dense or complete graph from coordinates, use Prim's `O(V²)` array version.
- Fewer than `V - 1` accepted edges means the graph is disconnected.
