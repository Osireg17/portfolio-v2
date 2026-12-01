---
title: Shortest Paths
description: "Choosing and deriving BFS, 0-1 BFS, Dijkstra, Bellman-Ford, Floyd-Warshall and DAG shortest paths, with an interactive trace, Java and Python."
sidebar:
  order: 16
---

A shortest-path problem asks for the cheapest route between vertices of a weighted graph. The first decision is the algorithm, and it is decided by two facts: what the edge costs are (all equal, only 0 and 1, non-negative, or possibly negative) and what you need (one source, one source with a limit on edges, or every pair).

:::note[Correctness invariant]
Every shortest-path algorithm keeps a distance estimate `dist[v]` that is never smaller than the true distance, and it improves estimates by relaxation: if `dist[u] + w < dist[v]`, set `dist[v] = dist[u] + w`. Dijkstra relaxes in order of increasing distance, so when a vertex is removed from the heap its estimate is final. That argument needs non-negative weights: a negative edge could later make an already-finished vertex cheaper.
:::

## Choose the algorithm

| Situation | Algorithm | Time | Notes |
|-----------|-----------|------|-------|
| All edges cost the same | BFS | `O(V + E)` | Distance is the number of edges. See [BFS and DFS](/notes/leetcode-patterns/graph-bfs-and-dfs/). |
| Edges cost 0 or 1 | 0-1 BFS | `O(V + E)` | A deque replaces the heap. |
| Non-negative costs, one source | Dijkstra | `O((V + E) log V)` | The default for weighted problems. |
| Negative edges allowed, one source | Bellman-Ford | `O(V · E)` | Detects a negative cycle reachable from the source. |
| Path limited to at most `k` edges | Bellman-Ford with `k` rounds | `O(k · E)` | Dijkstra does not respect the limit unless you put it in the state. |
| Graph is a DAG, any costs | Relax in topological order | `O(V + E)` | Handles negative edges. |
| Distances between all pairs, `V` small | Floyd-Warshall | `O(V³)` | Practical for `V` up to a few hundred. |

## When to recognise it

- "Minimum cost", "cheapest", "fastest", "least effort", "shortest time" on a graph or grid.
- "Minimum number of steps" with different costs per step.
- "Cheapest with at most `k` stops" (Bellman-Ford rounds, or Dijkstra with the stops in the state).
- The edge weight is hidden in the problem: a time difference, an effort, a probability (use `-log p` or a max-heap), an obstacle to remove.
- A `max` along a path rather than a sum (a minimax path). Dijkstra still works: use `max` instead of `+` in the relaxation, since non-decreasing path values are all it needs.

## When not to use it

- **Equal costs.** BFS is simpler and faster. Do not run Dijkstra on an unweighted graph.
- **Only connectivity matters.** Use [Union-Find](/notes/leetcode-patterns/union-find/) or a plain traversal.
- **You need a spanning structure, not paths.** Use a [minimum spanning tree](/notes/leetcode-patterns/minimum-spanning-trees/). A cheapest tree is not the same as cheapest routes from one vertex.
- **Dijkstra with negative edges.** It silently returns wrong answers. Check the constraints first.

## How to derive it

1. **Vertices and edges.** What is a position, and what does one move cost? If extra information changes the future (stops used, fuel left), put it in the vertex: `(city, stops)`.
2. **Classify the costs.** Equal, 0 or 1, non-negative, negative. This picks the algorithm.
3. **Decide what a relaxation does.** Usually `dist[u] + w`. For minimum effort it is `max(dist[u], w)`.
4. **Initialise** `dist[source] = 0` and everything else to infinity, using a type that cannot overflow when you add to it.
5. **Pick the order of relaxation:** heap order (Dijkstra), queue levels (BFS), deque (0-1 BFS), rounds over all edges (Bellman-Ford), intermediate vertices (Floyd-Warshall), topological order (DAG).
6. **Stop early** when the target is first removed from the heap, if only one target matters.

## Interactive visualisation

Watch Dijkstra grow a shortest-path tree from vertex 0, and watch Bellman-Ford relax every edge round after round. In Dijkstra mode each step takes the smallest tentative distance off the heap, finalises that vertex, and relaxes its outgoing edges. Stale heap entries are skipped. In Bellman-Ford mode, each round scans every edge, and the table of distances stops changing after at most `V - 1` rounds. It plays on its own: pause, step, switch between Java and Python, try the examples (including one with a negative edge), or edit the input.

<iframe class="viz" src="/notes/viz/graph-shortest-paths/walkthrough.html" title="shortest paths walkthrough" loading="lazy" allowfullscreen style="height:900px"></iframe>

The code below assumes `import java.util.*;` in Java and `import heapq`, `from collections import deque` and `INF = float("inf")` in Python. In Java, graphs use `record Edge(int to, int w) {}` and `INF = Long.MAX_VALUE / 4`, so adding two distances cannot overflow.

## Dijkstra

Keep a min-heap of `(distance, vertex)`. Pop the closest vertex. If the popped distance is bigger than the recorded one, it is a stale entry and is skipped (lazy deletion: Java's and Python's heaps cannot decrease a key, so a vertex may sit in the heap several times). Otherwise relax each outgoing edge.

```java
static long[] dijkstra(List<List<Edge>> g, int s, int[] parent) {
    int n = g.size();
    long[] dist = new long[n];
    Arrays.fill(dist, INF);
    Arrays.fill(parent, -1);
    PriorityQueue<long[]> pq = new PriorityQueue<>((a, b) -> Long.compare(a[0], b[0]));
    dist[s] = 0;
    pq.offer(new long[]{0, s});
    while (!pq.isEmpty()) {
        long[] top = pq.poll();
        int u = (int) top[1];
        if (top[0] > dist[u]) continue;           // stale entry: a shorter route was found already
        for (Edge e : g.get(u)) {
            long nd = dist[u] + e.w();
            if (nd < dist[e.to()]) {
                dist[e.to()] = nd;
                parent[e.to()] = u;
                pq.offer(new long[]{nd, e.to()});
            }
        }
    }
    return dist;
}
```

```python
def dijkstra(g, s):
    n = len(g)
    dist = [INF] * n
    parent = [-1] * n
    dist[s] = 0
    heap = [(0, s)]
    while heap:
        d, u = heapq.heappop(heap)
        if d > dist[u]:
            continue                              # stale entry: a shorter route was found already
        for v, w in g[u]:
            nd = d + w
            if nd < dist[v]:
                dist[v] = nd
                parent[v] = u
                heapq.heappush(heap, (nd, v))
    return dist, parent
```

`O((V + E) log V)` time and `O(V + E)` space (the heap can hold up to `E` entries because of lazy deletion). To recover the path, follow `parent` from the target back to the source and reverse it.

```java
static List<Integer> pathTo(int[] parent, int t) {
    LinkedList<Integer> p = new LinkedList<>();
    for (int v = t; v != -1; v = parent[v]) p.addFirst(v);
    return p;
}
```

```python
def path_to(parent, t):
    p = []
    while t != -1:
        p.append(t)
        t = parent[t]
    return p[::-1]
```

Check `dist[t] != INF` first: an unreachable target has no path, and `parent[t]` is still -1.

**Why it works.** Suppose Dijkstra removes `v` with distance `d`, and some shorter path to `v` exists. Follow that path from the source until it leaves the finished set. The first vertex outside it, `x`, has had its edge relaxed from a finished vertex, so `x` is in the heap with a value no bigger than the path's length so far. With non-negative weights, `x` is at most `d`, so it would have been removed before `v`. That contradicts the choice of `v`.

**Variations.**

- Maximum probability: use a max-heap and multiply, or minimise `-log p`.
- Minimum effort or bottleneck: relax with `max(dist[u], w)`.
- Counting shortest paths: keep `ways[v]`. When `nd < dist[v]`, set `ways[v] = ways[u]`. When `nd == dist[v]`, add `ways[u]`.
- State graphs: the vertex is `(position, extra)`, and `dist` is a map or a 2-D array.

## 0-1 BFS

When every cost is 0 or 1, a deque does the heap's job. A free edge pushes to the front, so it is explored before anything that costs more. The deque always holds at most two distinct distance values.

```java
static int[] zeroOneBfs(List<List<Edge>> g, int s) {
    int n = g.size();
    int[] dist = new int[n];
    Arrays.fill(dist, Integer.MAX_VALUE);
    Deque<Integer> dq = new ArrayDeque<>();
    dist[s] = 0;
    dq.offerFirst(s);
    while (!dq.isEmpty()) {
        int u = dq.pollFirst();
        for (Edge e : g.get(u)) {
            int nd = dist[u] + e.w();
            if (nd < dist[e.to()]) {
                dist[e.to()] = nd;
                if (e.w() == 0) dq.offerFirst(e.to());   // free move: explore it now
                else dq.offerLast(e.to());
            }
        }
    }
    return dist;
}
```

```python
def zero_one_bfs(g, s):
    dist = [INF] * len(g)
    dist[s] = 0
    dq = deque([s])
    while dq:
        u = dq.popleft()
        for v, w in g[u]:
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                if w == 0:
                    dq.appendleft(v)              # free move: explore it now
                else:
                    dq.append(v)
    return dist
```

`O(V + E)`. Grid problems often fit: moving along an existing arrow costs 0 and changing it costs 1, or passing through an empty cell costs 0 and removing an obstacle costs 1.

## Bellman-Ford

Relax every edge, and repeat. After round `i`, every shortest path that uses at most `i` edges is correct. A shortest path without a cycle has at most `V - 1` edges, so `V - 1` rounds suffice. If one more round still improves something, a negative cycle is reachable from the source and no shortest path exists.

```java
static long[] bellmanFord(int n, int[][] edges, int s) {     // edges: {from, to, weight}
    long[] dist = new long[n];
    Arrays.fill(dist, INF);
    dist[s] = 0;
    for (int round = 1; round < n; round++) {
        boolean changed = false;
        for (int[] e : edges) {
            if (dist[e[0]] != INF && dist[e[0]] + e[2] < dist[e[1]]) {
                dist[e[1]] = dist[e[0]] + e[2];
                changed = true;
            }
        }
        if (!changed) return dist;                          // settled early
    }
    for (int[] e : edges)                                   // one more pass: a change means a negative cycle
        if (dist[e[0]] != INF && dist[e[0]] + e[2] < dist[e[1]]) return null;
    return dist;
}
```

```python
def bellman_ford(n, edges, s):                              # edges: (from, to, weight)
    dist = [INF] * n
    dist[s] = 0
    for _ in range(n - 1):
        changed = False
        for a, b, w in edges:
            if dist[a] + w < dist[b]:
                dist[b] = dist[a] + w
                changed = True
        if not changed:
            return dist                                     # settled early
    for a, b, w in edges:                                   # one more pass: a change means a negative cycle
        if dist[a] + w < dist[b]:
            return None
    return dist
```

`O(V · E)` time and `O(V)` space. The `dist[a] != INF` guard matters in Java: adding a negative weight to a huge sentinel would otherwise produce a falsely small number. An undirected edge with a negative weight is itself a negative cycle (go back and forth), so Bellman-Ford on such a graph needs both directions listed and will report the cycle.

### At most k edges

Because round `i` is exactly the best path with at most `i` edges, stopping after `k` rounds answers "cheapest with at most `k` edges". Relax from a copy of the previous round's distances, so a single round never uses two edges.

```java
static long atMostKEdges(int n, int[][] edges, int s, int t, int k) {
    long[] dist = new long[n];
    Arrays.fill(dist, INF);
    dist[s] = 0;
    for (int round = 0; round < k; round++) {
        long[] next = dist.clone();                         // read last round's values only
        for (int[] e : edges)
            if (dist[e[0]] != INF && dist[e[0]] + e[2] < next[e[1]]) next[e[1]] = dist[e[0]] + e[2];
        dist = next;
    }
    return dist[t] == INF ? -1 : dist[t];
}
```

```python
def at_most_k_edges(n, edges, s, t, k):
    dist = [INF] * n
    dist[s] = 0
    for _ in range(k):
        nxt = dist[:]                                       # read last round's values only
        for a, b, w in edges:
            if dist[a] + w < nxt[b]:
                nxt[b] = dist[a] + w
        dist = nxt
    return -1 if dist[t] == INF else dist[t]
```

For Cheapest Flights Within K Stops, `k` stops means `k + 1` edges, so pass `k + 1`. Without the copy, a single round could chain several edges and exceed the limit.

## Floyd-Warshall

Let `d[i][j]` start as the direct edge cost, `0` on the diagonal and infinity otherwise. After the loop for intermediate vertex `k`, `d[i][j]` is the shortest path that uses only vertices `0..k` as intermediate stops. The loop over `k` must be the outermost one.

```java
static boolean floyd(long[][] d) {                          // returns true if a negative cycle exists
    int n = d.length;
    for (int k = 0; k < n; k++)
        for (int i = 0; i < n; i++) {
            if (d[i][k] == INF) continue;
            for (int j = 0; j < n; j++) {
                if (d[k][j] == INF) continue;
                d[i][j] = Math.min(d[i][j], d[i][k] + d[k][j]);
            }
        }
    for (int i = 0; i < n; i++) if (d[i][i] < 0) return true;
    return false;
}
```

```python
def floyd(d):                                               # returns True if a negative cycle exists
    n = len(d)
    for k in range(n):
        for i in range(n):
            if d[i][k] == INF:
                continue
            for j in range(n):
                if d[i][k] + d[k][j] < d[i][j]:
                    d[i][j] = d[i][k] + d[k][j]
    return any(d[i][i] < 0 for i in range(n))
```

`O(V³)` time and `O(V²)` space. A negative value on the diagonal after the run means the vertex lies on a negative cycle. For "which cities are reachable within a threshold" problems, run it once and then scan the matrix.

## Shortest paths in a DAG

If the graph is acyclic, process vertices in topological order and relax their outgoing edges. Each vertex's distance is final when it is processed, whatever the weights are, so negative edges are fine and the cost is only `O(V + E)`.

```java
static long[] dagShortest(List<List<Edge>> g, int s) {
    int n = g.size();
    int[] indeg = new int[n];
    for (List<Edge> es : g) for (Edge e : es) indeg[e.to()]++;
    Deque<Integer> q = new ArrayDeque<>();
    for (int v = 0; v < n; v++) if (indeg[v] == 0) q.offer(v);
    long[] dist = new long[n];
    Arrays.fill(dist, INF);
    dist[s] = 0;
    while (!q.isEmpty()) {
        int u = q.poll();
        for (Edge e : g.get(u)) {
            if (dist[u] != INF && dist[u] + e.w() < dist[e.to()]) dist[e.to()] = dist[u] + e.w();
            if (--indeg[e.to()] == 0) q.offer(e.to());
        }
    }
    return dist;
}
```

```python
def dag_shortest(g, s):
    n = len(g)
    indeg = [0] * n
    for edges in g:
        for v, _ in edges:
            indeg[v] += 1
    q = deque(v for v in range(n) if indeg[v] == 0)
    dist = [INF] * n
    dist[s] = 0
    while q:
        u = q.popleft()
        for v, w in g[u]:
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
            indeg[v] -= 1
            if indeg[v] == 0:
                q.append(v)
    return dist
```

Negating the weights turns this into the longest path in a DAG, which is how dependency-with-durations problems are solved (see [Topological Sort](/notes/leetcode-patterns/topological-sort/)).

## Comparing the algorithms

| | BFS | 0-1 BFS | Dijkstra | Bellman-Ford | Floyd-Warshall |
|---|---|---|---|---|---|
| Edge costs | Equal | 0 or 1 | Non-negative | Any | Any |
| Negative cycle | n/a | n/a | Not handled | Detected | Detected on the diagonal |
| Answers | One source | One source | One source | One source (or `k` edges) | All pairs |
| Time | `V + E` | `V + E` | `(V + E) log V` | `V · E` | `V³` |
| Data structure | Queue | Deque | Heap | Edge list | Matrix |
| Typical limit | `10^5` to `10^6` | `10^5` to `10^6` | `10^5` | `V · E` up to about `10^7` | `V` up to about 400 |

## Complexity

BFS and 0-1 BFS are `O(V + E)`. Dijkstra with a binary heap is `O((V + E) log V)`. Bellman-Ford is `O(V · E)`, or `O(k · E)` with a round limit. Floyd-Warshall is `O(V³)` time and `O(V²)` space. All of them need `O(V)` extra space for distances, except Floyd-Warshall's matrix.

## Edge cases and pitfalls

- **Overflow.** `Integer.MAX_VALUE + w` wraps to a negative number. Use `long` with a sentinel of `Long.MAX_VALUE / 4`, or check for the sentinel before adding.
- **Negative weights with Dijkstra.** Wrong answers, with no error. If a negative edge is possible, use Bellman-Ford.
- **Forgetting the stale-entry check.** Without `if (d > dist[u]) continue`, the result is still correct, but every stale heap entry re-scans the vertex's edges for nothing.
- **Unreachable vertices.** Their distance stays at the sentinel. Return -1 or handle it before using the value.
- **Stops versus edges.** `k` stops is `k + 1` edges.
- **Dijkstra and an edge limit.** Dijkstra can settle a vertex with a cheaper route that uses too many edges. Put the count in the state or use Bellman-Ford rounds.
- **Directed or not.** An undirected graph needs each edge added in both directions. A negative undirected edge is a negative cycle.
- **Floyd loop order.** `k` must be the outer loop.
- **Parallel edges and self-loops.** They are harmless to the algorithms but can break code that assumes at most one edge between two vertices, such as a matrix filled with plain assignment. Use `min`.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 743 | [Network Delay Time](https://leetcode.com/problems/network-delay-time/) | Medium | Textbook Dijkstra: the answer is the largest finished distance, or -1 if some node is unreachable. |
| Fundamentals | 1514 | [Path with Maximum Probability](https://leetcode.com/problems/path-with-maximum-probability/) | Medium | Dijkstra with a max-heap and multiplication instead of addition. |
| Fundamentals | 1334 | [Find the City With the Smallest Number of Neighbors at a Threshold Distance](https://leetcode.com/problems/find-the-city-with-the-smallest-number-of-neighbors-at-a-threshold-distance/) | Medium | All-pairs distances with Floyd-Warshall, then count within the threshold. |
| Intermediate | 787 | [Cheapest Flights Within K Stops](https://leetcode.com/problems/cheapest-flights-within-k-stops/) | Medium | Bellman-Ford limited to `k + 1` rounds, relaxing from a copy. |
| Intermediate | 1631 | [Path With Minimum Effort](https://leetcode.com/problems/path-with-minimum-effort/) | Medium | A minimax path on a grid: Dijkstra relaxing with `max`. |
| Intermediate | 1976 | [Number of Ways to Arrive at Destination](https://leetcode.com/problems/number-of-ways-to-arrive-at-destination/) | Medium | Dijkstra that also counts shortest paths. Use `long` and a modulus. |
| Intermediate | 1129 | [Shortest Path with Alternating Colors](https://leetcode.com/problems/shortest-path-with-alternating-colors/) | Medium | BFS where the vertex is `(node, colour of the last edge)`. |
| Advanced | 1368 | [Minimum Cost to Make at Least One Valid Path in a Grid](https://leetcode.com/problems/minimum-cost-to-make-at-least-one-valid-path-in-a-grid/) | Hard | 0-1 BFS: following an arrow is free, changing it costs 1. |
| Advanced | 778 | [Swim in Rising Water](https://leetcode.com/problems/swim-in-rising-water/) | Hard | Another minimax path: Dijkstra on cell heights, or binary search plus BFS. |
| Advanced | 2290 | [Minimum Obstacle Removal to Reach Corner](https://leetcode.com/problems/minimum-obstacle-removal-to-reach-corner/) | Hard | 0-1 BFS on a grid: obstacles cost 1, empty cells cost 0. |
| Advanced | 2203 | [Minimum Weighted Subgraph With the Required Paths](https://leetcode.com/problems/minimum-weighted-subgraph-with-the-required-paths/) | Hard | Three Dijkstra runs (two from the sources, one on the reversed graph from the destination), then minimise over a meeting vertex. |
| Advanced | 1928 | [Minimum Cost to Reach Destination in Time](https://leetcode.com/problems/minimum-cost-to-reach-destination-in-time/) | Hard | Two limits at once: put time in the state and minimise cost. |

## Key takeaways

- Pick the algorithm from the edge costs and the question: BFS for equal costs, 0-1 BFS for 0 and 1, Dijkstra for non-negative costs, Bellman-Ford for negatives or an edge limit, Floyd-Warshall for all pairs.
- Dijkstra's heap order is what makes a removed vertex final, and that needs non-negative weights.
- Put extra constraints (stops, fuel, colour) into the state, or use a round-limited Bellman-Ford.
- Guard the infinity sentinel so addition cannot overflow.
