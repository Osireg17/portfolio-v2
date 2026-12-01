---
title: Graph Connectivity and Spanning Trees — Reference
description: Bipartite checks, minimum spanning trees, strongly connected components, bridges and articulation points in Java.
sidebar:
  order: 22
---

This reference stays within the existing Graphs pattern. Start with [BFS/DFS and graph representation](/notes/leetcode-patterns/graph-bfs-and-dfs/); use [Union-Find](/notes/leetcode-patterns/union-find/) for incremental undirected connectivity. The first two sections are common interview tools; SCCs and low-link algorithms are advanced reference material.

## Revision: choose the connectivity question

| Question | Choose | Avoid when |
|----------|--------|------------|
| Can the graph be split into two groups with every edge crossing groups? | Two-colouring BFS/DFS | Edges are directed dependencies; use topological or SCC reasoning. |
| Cheapest edges connecting every vertex of an undirected weighted graph? | Kruskal or Prim | You need shortest paths from a source; use a shortest-path algorithm. |
| Which vertices mutually reach one another in a directed graph? | Kosaraju or Tarjan SCC | The graph is undirected; ordinary components suffice. |
| Which single edge or vertex disconnects an undirected graph? | Bridges or articulation points | The task asks only whether the graph is connected. |

## Bipartite graphs: two-colouring

**Recognise:** two teams, groups, or alternating states with every undirected edge required to cross the groups. **Avoid:** a directed prerequisite graph or a request for minimum cuts. Colour each component with `0/1`, assigning every neighbour the opposite colour. A same-colour edge is a conflict. The invariant is that every examined edge connects opposite colours; a conflict proves an odd cycle. A graph is bipartite exactly when it has no odd cycle.

**Example:** path `0–1–2` colours `[0,1,0]`. Add `2–0` and the last edge joins equal colours, so the triangle is not bipartite. Check every component, including isolated vertices; a self-loop is an immediate conflict.

```java
public static boolean isBipartite(java.util.List<java.util.List<Integer>> g) {
    int[] colour = new int[g.size()];
    java.util.Arrays.fill(colour, -1);
    java.util.Deque<Integer> queue = new java.util.ArrayDeque<>();
    for (int start = 0; start < g.size(); start++) {
        if (colour[start] != -1) continue;
        colour[start] = 0;
        queue.offer(start);
        while (!queue.isEmpty()) {
            int u = queue.poll();
            for (int v : g.get(u)) {
                if (colour[v] == colour[u]) return false;
                if (colour[v] == -1) {
                    colour[v] = 1 - colour[u];
                    queue.offer(v);
                }
            }
        }
    }
    return true;
}
```

O(V+E) time and O(V) space. The adjacency list must represent an **undirected** relation; if input supplies one direction per pair, insert both directions. **Practice by learning stage:** Fundamentals — Is Graph Bipartite? (785); Intermediate — Possible Bipartition (886); Advanced — Divide Nodes Into the Maximum Number of Groups (2493), which combines bipartite checking with BFS layers.

## Minimum spanning trees

An MST connects all vertices of a **connected undirected weighted** graph with the smallest total edge weight. It does not minimise the route from one chosen source to every vertex. Negative edge weights are allowed. If the graph is disconnected, there is no spanning tree; a minimum spanning **forest** exists instead.

### Kruskal's algorithm

**Recognise:** a list of weighted edges is already available, or sorting edges is convenient. **Avoid:** a directed graph or a shortest-path question. Sort edges by weight and accept an edge only when it joins two currently separate components. The invariant is the **cut property**: the lightest edge crossing a cut can be part of some MST. Union-Find prevents a chosen edge from creating a cycle.

**Example:** edges `0–1:1`, `1–2:2`, `0–2:4` are considered in that order. Accept weights 1 and 2, skip weight 4 because its endpoints are already connected; total is 3.

```java
// Returns empty when the graph is disconnected. Edges are {u, v, weight}.
public static java.util.OptionalLong kruskal(int n, int[][] edges) {
    if (n == 0) return java.util.OptionalLong.of(0);
    int[][] sorted = edges.clone();
    java.util.Arrays.sort(sorted, java.util.Comparator.comparingInt(e -> e[2]));
    int[] parent = new int[n], size = new int[n];
    for (int i = 0; i < n; i++) { parent[i] = i; size[i] = 1; }
    long total = 0;
    int chosen = 0;
    for (int[] edge : sorted) {
        int a = root(parent, edge[0]), b = root(parent, edge[1]);
        if (a == b) continue;
        if (size[a] < size[b]) { int t = a; a = b; b = t; }
        parent[b] = a;
        size[a] += size[b];
        total += edge[2];
        if (++chosen == n - 1) break;
    }
    return chosen == n - 1 ? java.util.OptionalLong.of(total)
                            : java.util.OptionalLong.empty();
}

private static int root(int[] parent, int x) {
    while (x != parent[x]) {
        parent[x] = parent[parent[x]];
        x = parent[x];
    }
    return x;
}
```

O(E log E + E·α(V) + V) time and O(V+E) space because the edge array is copied. Parallel edges and equal weights are fine; the particular MST can vary. Validate vertex indices and ensure the total fits in `long`. **Practice:** Fundamentals — Min Cost to Connect All Points (1584); Intermediate — Connecting Cities With Minimum Cost (1135); Advanced — Find Critical and Pseudo-Critical Edges in Minimum Spanning Tree (1489).

### Prim's algorithm

**Recognise:** adjacency lists are already built and you want to grow a tree from one vertex. **Avoid:** directed edges or shortest-path queries; the heap key is an **edge cost into the tree**, not distance from the start. The invariant is that `inTree` vertices form one connected tree; the cheapest edge crossing from that tree to an outside vertex is safe by the cut property.

**Example:** on the same triangle, start at 0. Take `0–1:1`; from the tree `{0,1}`, take `1–2:2` instead of `0–2:4`. Total is 3. Stale heap edges targeting vertices already in the tree are skipped.

```java
// Undirected g[u] contains {neighbour, weight} for both directions.
public static java.util.OptionalLong prim(java.util.List<java.util.List<int[]>> g) {
    if (g.isEmpty()) return java.util.OptionalLong.of(0);
    boolean[] inTree = new boolean[g.size()];
    java.util.PriorityQueue<long[]> heap = new java.util.PriorityQueue<>(
        java.util.Comparator.comparingLong(e -> e[0]));
    heap.offer(new long[] {0, 0});
    long total = 0;
    int chosen = 0;
    while (!heap.isEmpty() && chosen < g.size()) {
        long[] entry = heap.poll();
        int u = (int) entry[1];
        if (inTree[u]) continue;
        inTree[u] = true;
        chosen++;
        total += entry[0];
        for (int[] edge : g.get(u)) if (!inTree[edge[0]])
            heap.offer(new long[] {edge[1], edge[0]});
    }
    return chosen == g.size() ? java.util.OptionalLong.of(total)
                              : java.util.OptionalLong.empty();
}
```

O(E log E + V) time and O(V+E) space with a binary heap that may contain stale edges. A single isolated vertex has MST weight 0; disconnected graphs return empty. **Practice:** Fundamentals — Min Cost to Connect All Points (1584); Intermediate — Connecting Cities With Minimum Cost (1135); Advanced — Find Critical and Pseudo-Critical Edges in Minimum Spanning Tree (1489), usually easier to reason about with Kruskal.

### Prim vs Kruskal

| | Prim | Kruskal |
|---|------|---------|
| Input that fits naturally | Adjacency list | Edge list |
| Choice | Cheapest edge leaving the current tree | Cheapest remaining edge joining different components |
| Main structure | Min-heap and visited set | Sorted edges and Union-Find |
| Disconnected input | Grows one component; report failure or restart for a forest | Naturally builds a forest; report failure if V−1 edges were not chosen |

Both rely on the cut property. Neither is a shortest-path algorithm: an MST path between two vertices can be longer than a path outside that MST.

## Strongly connected components

In a directed graph, an SCC is a maximal set where every vertex can reach every other. Ordinary undirected connected components and Union-Find cannot recover this directed relation. Example: `0→1→2→0` and `2→3` produce SCCs `{0,1,2}` and `{3}`. Condensing each SCC into one vertex produces a DAG, useful for dependency reasoning.

### Kosaraju's algorithm

**Recognise:** directed mutual reachability; a two-pass method is easy to explain. **Avoid:** undirected connectivity or a task that only needs one reachability query. First DFS stores vertices after their descendants finish. Reverse all edges. Process vertices in reverse finish order; each second-pass traversal collects one SCC. The order ensures a traversal does not leak into a previously uncollected component.

```java
public static java.util.List<java.util.List<Integer>> kosaraju(
        java.util.List<java.util.List<Integer>> g) {
    int n = g.size();
    var reverse = new java.util.ArrayList<java.util.List<Integer>>();
    for (int i = 0; i < n; i++) reverse.add(new java.util.ArrayList<>());
    for (int u = 0; u < n; u++) for (int v : g.get(u)) reverse.get(v).add(u);
    boolean[] seen = new boolean[n];
    var finishOrder = new java.util.ArrayList<Integer>();
    for (int u = 0; u < n; u++) if (!seen[u]) finishDfs(u, g, seen, finishOrder);
    java.util.Arrays.fill(seen, false);
    var components = new java.util.ArrayList<java.util.List<Integer>>();
    for (int i = n - 1; i >= 0; i--) {
        int u = finishOrder.get(i);
        if (seen[u]) continue;
        var component = new java.util.ArrayList<Integer>();
        collectDfs(u, reverse, seen, component);
        components.add(component);
    }
    return components;
}

private static void finishDfs(int u, java.util.List<java.util.List<Integer>> g,
                              boolean[] seen, java.util.List<Integer> order) {
    seen[u] = true;
    for (int v : g.get(u)) if (!seen[v]) finishDfs(v, g, seen, order);
    order.add(u);
}

private static void collectDfs(int u, java.util.List<java.util.List<Integer>> g,
                               boolean[] seen, java.util.List<Integer> component) {
    seen[u] = true;
    component.add(u);
    for (int v : g.get(u)) if (!seen[v]) collectDfs(v, g, seen, component);
}
```

O(V+E) time and space, including the reversed graph. Deep recursion can overflow; use explicit DFS frames if V is large. **Practice by learning stage:** Fundamentals — Find if Path Exists in Graph (1971), as a one-way reachability baseline; Intermediate — Find Eventual Safe States (802), which can be reasoned about through cycle-containing SCCs; Advanced — Maximum Employees to Be Invited to a Meeting (2127), a functional-graph cycle problem where SCC reasoning helps.

### Tarjan's algorithm

**Recognise:** the same SCC question when one DFS pass is desirable. **Avoid:** using undirected bridge low-link rules here; SCC low-link treats only vertices **still on the stack** as back edges. Give every vertex a discovery index `index[u]` and `low[u]`, the earliest active index reachable through its DFS subtree. If `low[u] == index[u]`, `u` roots an SCC: pop until `u`.

In `0→1→2→0`, the back edge lowers `low[2]` to `index[0]`, which propagates to 1 and 0; all three pop together. An edge from the cycle to 3 does not lower its low-link because 3 finishes and leaves the stack.

```java
public static java.util.List<java.util.List<Integer>> tarjanScc(
        java.util.List<java.util.List<Integer>> g) {
    int n = g.size();
    int[] index = new int[n], low = new int[n], next = {0};
    java.util.Arrays.fill(index, -1);
    boolean[] onStack = new boolean[n];
    java.util.Deque<Integer> stack = new java.util.ArrayDeque<>();
    var components = new java.util.ArrayList<java.util.List<Integer>>();
    for (int u = 0; u < n; u++) if (index[u] == -1)
        sccDfs(u, g, index, low, next, onStack, stack, components);
    return components;
}

private static void sccDfs(int u, java.util.List<java.util.List<Integer>> g,
                           int[] index, int[] low, int[] next, boolean[] onStack,
                           java.util.Deque<Integer> stack,
                           java.util.List<java.util.List<Integer>> components) {
    index[u] = low[u] = next[0]++;
    stack.push(u);
    onStack[u] = true;
    for (int v : g.get(u)) {
        if (index[v] == -1) {
            sccDfs(v, g, index, low, next, onStack, stack, components);
            low[u] = Math.min(low[u], low[v]);
        } else if (onStack[v]) {
            low[u] = Math.min(low[u], index[v]);
        }
    }
    if (low[u] == index[u]) {
        var component = new java.util.ArrayList<Integer>();
        int v;
        do {
            v = stack.pop();
            onStack[v] = false;
            component.add(v);
        } while (v != u);
        components.add(component);
    }
}
```

O(V+E) time and O(V) extra space, aside from the input and returned components. Recursion depth can be V. Kosaraju is often simpler to recall; Tarjan avoids a reversed graph. **Practice by learning stage:** Fundamentals — Find if Path Exists in Graph (1971), for reachability basics; Intermediate — Find Eventual Safe States (802), for cycles and directed reachability; Advanced — Maximum Employees to Be Invited to a Meeting (2127), for functional-graph SCC reasoning.

## Bridges and articulation points

These are **undirected** low-link questions. A bridge is an edge whose removal increases the number of connected components. An articulation point is a vertex whose removal does so. The graph can already be disconnected: compare the component count before and after removal, or run the low-link DFS from every unvisited vertex. A tree edge `u–v` is a bridge if `low[v] > tin[u]`; a non-root `u` is an articulation point if some child has `low[v] >= tin[u]`. The DFS root is an articulation point only with more than one DFS child.

**Recognise:** critical connections, single points of failure, or network reliability. **Avoid:** general shortest paths or directed graphs; directed critical-edge variants need different methods. **Invariant:** `low[u]` is the earliest discovery time reachable from `u`'s DFS subtree by tree edges and at most one back edge. Skip the exact parent **edge ID**, not every edge to the parent vertex, so parallel edges are handled correctly.

**Example:** triangle `0–1–2–0` plus `1–3`. The triangle edges all have alternate routes; `1–3` is a bridge. Removing vertex 1 separates vertex 3 from the triangle, making 1 an articulation point. A self-loop is neither.

```java
public static final class CriticalResult {
    public final java.util.List<int[]> bridges;
    public final java.util.List<Integer> articulationPoints;
    CriticalResult(java.util.List<int[]> bridges, java.util.List<Integer> points) {
        this.bridges = bridges;
        this.articulationPoints = points;
    }
}

// Each undirected edge is {u, v}; its array position is its unique edge ID.
public static CriticalResult criticalConnections(int n, int[][] edges) {
    var g = new java.util.ArrayList<java.util.List<int[]>>();
    for (int i = 0; i < n; i++) g.add(new java.util.ArrayList<>());
    for (int id = 0; id < edges.length; id++) {
        int u = edges[id][0], v = edges[id][1];
        g.get(u).add(new int[] {v, id});
        g.get(v).add(new int[] {u, id});
    }
    int[] tin = new int[n], low = new int[n], timer = {0};
    java.util.Arrays.fill(tin, -1);
    boolean[] articulation = new boolean[n];
    var bridges = new java.util.ArrayList<int[]>();
    for (int u = 0; u < n; u++) if (tin[u] == -1)
        lowLinkDfs(u, -1, g, tin, low, timer, articulation, bridges);
    var points = new java.util.ArrayList<Integer>();
    for (int u = 0; u < n; u++) if (articulation[u]) points.add(u);
    return new CriticalResult(bridges, points);
}

private static void lowLinkDfs(int u, int parentEdge,
                               java.util.List<java.util.List<int[]>> g,
                               int[] tin, int[] low, int[] timer,
                               boolean[] articulation,
                               java.util.List<int[]> bridges) {
    tin[u] = low[u] = timer[0]++;
    int children = 0;
    for (int[] edge : g.get(u)) {
        int v = edge[0], id = edge[1];
        if (id == parentEdge) continue;
        if (tin[v] != -1) {
            low[u] = Math.min(low[u], tin[v]);
            continue;
        }
        children++;
        lowLinkDfs(v, id, g, tin, low, timer, articulation, bridges);
        low[u] = Math.min(low[u], low[v]);
        if (low[v] > tin[u]) bridges.add(new int[] {u, v});
        if (parentEdge != -1 && low[v] >= tin[u]) articulation[u] = true;
    }
    if (parentEdge == -1 && children > 1) articulation[u] = true;
}
```

O(V+E) time and O(V+E) space including adjacency lists and recursion; returned bridges can use O(E). For a graph with many vertices in one DFS chain, use an iterative frame implementation if Java stack depth is a risk. **Practice:** Fundamentals — Find if Path Exists in Graph (1971), for connectivity baseline; Intermediate — Number of Operations to Make Network Connected (1319), for component reasoning; Advanced — Critical Connections in a Network (1192) for bridges and Minimize Malware Spread II (928) for articulation-style reasoning (its full solution needs more than this template).

## Interview checklist

1. Directed or undirected? Weighted or unweighted? Can self-loops or parallel edges occur?
2. Does the answer concern paths, components, a cheapest connecting tree, or one critical removal?
3. Must disconnected components be processed separately?
4. Does the algorithm need an edge ID, parent vertex, active-stack flag, or union root to maintain its invariant?
5. Will recursion depth exceed the Java stack limit? Use iterative traversal or choose a naturally iterative algorithm when needed.
