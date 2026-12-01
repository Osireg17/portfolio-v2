---
title: Bridges and Articulation Points
description: Finding the edges and vertices whose removal disconnects an undirected graph with one low-link depth-first search, with critical connections, Java and Python.
sidebar:
  order: 21
---

A bridge is an edge whose removal disconnects part of an undirected graph. An articulation point (or cut vertex) is a vertex whose removal does the same. They mark the single points of failure in a network: the one cable, or the one router, that everything else depends on. One depth-first search finds all of them in `O(V + E)`, using the same low-link idea as Tarjan's algorithm for strongly connected components.

:::note[Correctness invariant]
Run a DFS and record `tin[u]`, the time `u` is first reached. Let `low[u]` be the smallest `tin` reachable from `u`'s DFS subtree by going down tree edges and then using at most one back edge. A tree edge `u → v` is a bridge exactly when `low[v] > tin[u]`: nothing in `v`'s subtree has a back edge to `u` or above, so cutting `u - v` strands the subtree. A non-root vertex `u` is a cut vertex when some child `v` has `low[v] >= tin[u]`: the subtree of `v` can reach `u` at best, never above it, so removing `u` strands it.
:::

## When to recognise it

- "Critical connections", "single points of failure", "which links or servers are essential".
- "Minimum number of days to disconnect" a grid or island, where one cell is the cut vertex.
- You are asked for every edge or vertex that, if removed, increases the number of connected components.
- A cycle structure question in an undirected graph: edges that are not bridges are exactly the edges that lie on some cycle.
- Preprocessing: collapsing the 2-edge-connected pieces (components with no bridges) into a tree, the bridge tree.

## When to use something else

- **Directed graph.** Use [strongly connected components](/notes/leetcode-patterns/strongly-connected-components/), which uses the same low-link idea with a stack.
- **Only the number of components or connectivity.** A plain [traversal or union-find](/notes/leetcode-patterns/graph-bfs-and-dfs/) is enough.
- **Edges arrive one at a time and you only need to know which closes a cycle.** [Union-find](/notes/leetcode-patterns/union-find/) is simpler (Redundant Connection).
- **Small graph, one query.** Removing each edge and recounting components costs `O(E · (V + E))` and is trivial to write. Use it as a correctness check, or when constraints allow.

## How to derive it

1. **Store each neighbour with its edge id.** The id lets you skip exactly the edge you arrived by, which also keeps parallel edges correct: two edges between the same pair are never bridges.
2. **DFS from every unvisited vertex.** Set `tin[u] = low[u] = timer++`.
3. **For each neighbour `v` of `u` (except through the parent edge):**
   - already visited: it is a back edge, so `low[u] = min(low[u], tin[v])`;
   - not visited: recurse, then `low[u] = min(low[u], low[v])`, and test the two conditions below.
4. **Bridge test** (after returning from child `v`): `low[v] > tin[u]` means the edge `u - v` is a bridge.
5. **Cut-vertex test:** for a non-root `u`, `low[v] >= tin[u]` for any child `v` means `u` is a cut vertex. For the root, count its DFS children: two or more means it is a cut vertex, because in a DFS tree, no edge links different children of the root.

The difference between `>` for bridges and `>=` for cut vertices is the whole algorithm. A bridge needs the subtree to be unable to reach even `u`, since the edge `u - v` is what is being removed. A cut vertex only needs it unable to get above `u`, because `u` itself is being removed.

## Worked example

Edges `0-1`, `1-2`, `2-0`, `1-3`, `3-4`. The triangle `0, 1, 2` has no bridge: every edge lies on a cycle. The edges `1-3` and `3-4` are bridges, and vertices `1` and `3` are cut vertices. DFS from 0: `tin` = 0 for vertex 0, 1 for vertex 1, 2 for vertex 2. Vertex 2 sees the back edge to 0, so `low[2] = 0`, then `low[1] = 0`. Going from 1 to 3 and 4 finds no back edges: `low[3] = 3`, `low[4] = 4`. Edge `1-3` has `low[3] = 3 > tin[1] = 1`, so it is a bridge. Edge `3-4` has `low[4] = 4 > tin[3] = 3`, so it is a bridge too.

## Implementation: bridges and cut vertices together

```java
static final class Lowlink {
    private final List<List<int[]>> g;                 // neighbour entries: {vertex, edge id}
    private final int[] tin, low;
    private final boolean[] cut;
    private final List<Integer> bridges = new ArrayList<>();   // edge ids
    private int timer = 0;

    Lowlink(int n, int[][] edges) {
        g = new ArrayList<>();
        for (int i = 0; i < n; i++) g.add(new ArrayList<>());
        for (int i = 0; i < edges.length; i++) {
            g.get(edges[i][0]).add(new int[]{edges[i][1], i});
            g.get(edges[i][1]).add(new int[]{edges[i][0], i});
        }
        tin = new int[n]; low = new int[n]; cut = new boolean[n];
        Arrays.fill(tin, -1);                              // -1 = not visited
        for (int s = 0; s < n; s++) if (tin[s] == -1) dfs(s, -1);
    }

    private void dfs(int u, int parentEdge) {
        tin[u] = low[u] = timer++;
        int children = 0;
        for (int[] nb : g.get(u)) {
            int v = nb[0], id = nb[1];
            if (id == parentEdge) continue;                // skip the edge we arrived by
            if (tin[v] != -1) {
                low[u] = Math.min(low[u], tin[v]);         // back edge to an ancestor
            } else {
                dfs(v, id);
                children++;
                low[u] = Math.min(low[u], low[v]);
                if (low[v] > tin[u]) bridges.add(id);      // u - v is a bridge
                if (parentEdge != -1 && low[v] >= tin[u]) cut[u] = true;   // u is a cut vertex
            }
        }
        if (parentEdge == -1 && children >= 2) cut[u] = true;  // the root separates its children
    }

    List<Integer> bridges() { return bridges; }
    boolean[] cutVertices() { return cut; }
}
```

```python
def lowlink(n, edges):
    g = [[] for _ in range(n)]                 # neighbour entries: (vertex, edge id)
    for i, (a, b) in enumerate(edges):
        g[a].append((b, i))
        g[b].append((a, i))
    tin = [-1] * n                             # -1 = not visited
    low = [0] * n
    cut = [False] * n
    bridges = []                               # edge ids
    timer = [0]

    def dfs(u, parent_edge):
        tin[u] = low[u] = timer[0]
        timer[0] += 1
        children = 0
        for v, eid in g[u]:
            if eid == parent_edge:
                continue                       # skip the edge we arrived by
            if tin[v] != -1:
                low[u] = min(low[u], tin[v])   # back edge to an ancestor
            else:
                dfs(v, eid)
                children += 1
                low[u] = min(low[u], low[v])
                if low[v] > tin[u]:
                    bridges.append(eid)        # u - v is a bridge
                if parent_edge != -1 and low[v] >= tin[u]:
                    cut[u] = True              # u is a cut vertex
        if parent_edge == -1 and children >= 2:
            cut[u] = True                      # the root separates its children

    for s in range(n):
        if tin[s] == -1:
            dfs(s, -1)
    return bridges, cut
```

`O(V + E)` time and `O(V + E)` space. The result lists bridges by edge id, so you can map them back to the original pair `edges[id]`. For Critical Connections in a Network, return `edges[id]` for each id in `bridges`.

To find only bridges, drop `cut` and `children`. To find only cut vertices, drop `bridges`.

## Why skip the parent edge, not the parent vertex

If you skip the parent vertex, two parallel edges between `u` and `v` look like one, and the second one (a real back edge that makes both non-bridges) is ignored, so a bridge is reported where there is none. Skipping by edge id means the second copy is seen as a back edge, and `low[v]` drops to `tin[u]`, which fails `low[v] > tin[u]`. Most LeetCode inputs have no parallel edges, but the id version costs nothing and is always right.

## Using the result

- **The graph's bridges split it into 2-edge-connected components.** Remove all bridges and each remaining component has no single edge whose loss disconnects it. Contracting those components gives a tree.
- **Cut vertices on a grid** are land cells that are the only link between two groups of land. For Minimum Number of Days to Disconnect Island, the answer is 0 if the land is already disconnected or empty, 1 if an articulation point exists (or a single cell), and otherwise 2.
- **"Which edge can I add to remove the most bridges?"** Build the bridge tree and connect the two ends of its longest path. That is advanced, but it starts from this algorithm.

## Complexity

`O(V + E)` time, one DFS. `O(V + E)` space for the graph with edge ids, plus `O(V)` for `tin`, `low` and the recursion stack. The brute-force alternative (delete one edge or vertex, count components) takes `O(E · (V + E))` for bridges and `O(V · (V + E))` for cut vertices.

## Edge cases and pitfalls

- **Disconnected graphs.** Start a DFS from every unvisited vertex. Bridges and cut vertices are found per component.
- **Parent edge, not parent vertex.** See above.
- **`>` versus `>=`.** Bridges use strict `>`, cut vertices use `>=`. Mixing them up reports a cycle edge as a bridge, or misses a cut vertex.
- **The root is special.** A root is a cut vertex only if it has two or more DFS children. The `>=` rule would wrongly flag every root with a child.
- **Self-loops** are back edges to the vertex itself, so they change nothing.
- **A graph with a single edge.** That edge is a bridge, and neither endpoint is a cut vertex (removing one leaves a single vertex).
- **Undirected only.** For a directed graph the same code produces nonsense.
- **Recursion depth.** A path of `10^5` vertices overflows the stack. Use an explicit stack storing the neighbour index per frame, which Python in particular may need on long chains.
- **Do not reuse `tin` and `low` between runs.** Allocate fresh arrays for each graph.

## Practice progression

Problems that need low-link are rare and mostly Hard, so treat this page as reference first.

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 684 | [Redundant Connection](https://leetcode.com/problems/redundant-connection/) | Medium | The converse idea: in a tree plus one edge, the edges that are not bridges form the cycle. Solve it with union-find. |
| Advanced | 1192 | [Critical Connections in a Network](https://leetcode.com/problems/critical-connections-in-a-network/) | Hard | The textbook problem: return every bridge. Use edge ids and watch the recursion depth. |
| Advanced | 1568 | [Minimum Number of Days to Disconnect Island](https://leetcode.com/problems/minimum-number-of-days-to-disconnect-island/) | Hard | Articulation points on a grid, with the answer capped at 2. |

## Key takeaways

- A bridge is an edge, and a cut vertex is a vertex, whose removal disconnects an undirected graph.
- One DFS with `tin` and `low` finds both: bridge when `low[v] > tin[u]`, cut vertex when `low[v] >= tin[u]` (and root with two children).
- Skip the parent edge by id, so parallel edges are handled correctly.
- Same low-link idea as Tarjan's SCC, applied to undirected graphs without a stack.
