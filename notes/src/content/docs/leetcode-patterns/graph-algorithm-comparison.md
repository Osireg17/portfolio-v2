---
title: Choosing a Graph Algorithm
description: A decision guide that compares the graph algorithms by what they answer, their constraints, cost and trade-offs, so you can pick the right one for an unfamiliar problem.
sidebar:
  order: 22
---

Most graph problems are solved by picking the right algorithm, not by inventing one. This page puts every graph algorithm in the section side by side so you can choose between them. Start with the question the problem asks, then check the constraints (direction, edge costs, size), then compare the candidates.

## Step 1: what is the question?

| The problem asks | Algorithm family | Page |
|------------------|------------------|------|
| Is `b` reachable from `a`? How many groups? What is connected to what? | Traversal (BFS or DFS) or union-find | [BFS and DFS](/notes/leetcode-patterns/graph-bfs-and-dfs/), [Union-Find](/notes/leetcode-patterns/union-find/) |
| Fewest steps / edges / moves | BFS (multi-source if several starts) | [BFS and DFS](/notes/leetcode-patterns/graph-bfs-and-dfs/) |
| Cheapest route with costs | Dijkstra, 0-1 BFS, Bellman-Ford, Floyd-Warshall | [Shortest Paths](/notes/leetcode-patterns/graph-shortest-paths/) |
| A valid order, or "can everything finish?" | Topological sort | [Topological Sort](/notes/leetcode-patterns/topological-sort/) |
| Is there a cycle? | DFS colours, union-find, or Kahn | see Step 3 |
| Connect everything as cheaply as possible | Kruskal or Prim | [Minimum Spanning Trees](/notes/leetcode-patterns/minimum-spanning-trees/) |
| Split into two conflict-free groups | Two-colouring | [Bipartite Graphs](/notes/leetcode-patterns/bipartite-graphs/) |
| Which vertices form mutual-reachability groups | Kosaraju or Tarjan | [Strongly Connected Components](/notes/leetcode-patterns/strongly-connected-components/) |
| Which edge or vertex is a single point of failure | Low-link DFS | [Bridges and Articulation Points](/notes/leetcode-patterns/bridges-and-articulation-points/) |

If the input is not obviously a graph, model it first (vertices, edges, direction, costs) as described on [Graph Fundamentals](/notes/leetcode-patterns/graph-fundamentals/).

## Step 2: check the constraints

**Directed or undirected?**

- Directed: topological sort, SCC, directed cycle detection, Dijkstra and Bellman-Ford as stated.
- Undirected: MST, bipartite check, bridges and articulation points, union-find, undirected cycle detection.
- Many algorithms run on either; remember to store both directions for undirected edges.

**What are the edge costs?**

| Costs | Use |
|-------|-----|
| None, or all equal | BFS |
| Only 0 and 1 | 0-1 BFS |
| Non-negative | Dijkstra |
| May be negative | Bellman-Ford (or Floyd-Warshall for all pairs, or DAG order if acyclic) |

**How big is the graph?**

| Size | Consequence |
|------|-------------|
| `V + E` up to about `10^5` to `10^6` | `O(V + E)` or `O((V + E) log V)` only: traversal, Dijkstra, Kruskal, Prim, Tarjan |
| `V` a few hundred | Floyd-Warshall (`O(V³)`) and the `O(V²)` matrix Prim are fine |
| `V · E` up to about `10^7` | Bellman-Ford is fine |
| Complete graph from coordinates | Do not build `V²` edges for Kruskal without need. Use `O(V²)` Prim |

## Step 3: compare the commonly confused pairs

### BFS or DFS

| | BFS | DFS |
|---|---|---|
| Finds fewest edges | Yes | No |
| Natural for | Shortest unweighted path, levels, nearest, multi-source | Components, cycles, ordering, backtracking, bridges, SCC |
| Memory | Widest level | Deepest path |
| Pitfall | Marking on dequeue | Recursion depth |

Fewest steps: BFS. Everything else: DFS is usually shorter.

### BFS, 0-1 BFS or Dijkstra

All are "shortest path" tools. BFS counts edges, 0-1 BFS handles costs of 0 and 1 with a deque, and Dijkstra handles any non-negative cost with a heap. Using Dijkstra on an unweighted graph works but is slower for no gain. Using BFS on a weighted graph is wrong.

### Dijkstra or Bellman-Ford

| | Dijkstra | Bellman-Ford |
|---|---|---|
| Negative edges | No | Yes |
| Negative cycle | Not handled | Detected |
| Edge-count limit ("at most `k` stops") | Only if the count is in the state | Natural: stop after `k` rounds |
| Time | `(V + E) log V` | `V · E` |

Prefer Dijkstra unless the statement mentions negative weights or a limit on the number of edges.

### Dijkstra, Floyd-Warshall, or many runs

One source: Dijkstra. All pairs on a small graph: Floyd-Warshall, because it is short and handles negative edges. All pairs on a large sparse graph: Dijkstra from each source, if you can afford `V` runs.

### Shortest path or MST

The two are often confused because both pick edges from a weighted graph.

| | Shortest path tree | Minimum spanning tree |
|---|---|---|
| Question | Cheapest route from one source to every vertex | Cheapest set of edges connecting all vertices |
| Objective | Minimise each distance from the source | Minimise the total weight of the tree |
| Directed graphs | Yes | No (undirected) |
| Result | Depends on the source | Independent of any source |

A cheapest tree can force a long detour between two vertices, so the MST is not a shortest-path tree. If the problem names a source and asks for a path cost, it is shortest paths. If it asks to connect all vertices at minimum total cost, it is an MST.

### Kruskal or Prim

Kruskal sorts the edges and uses union-find: best when you already have an edge list or the graph is sparse. Prim grows a tree: best on adjacency lists, and its heap-free `O(V²)` form is best on dense or complete graphs.

### Union-find or traversal for connectivity

| | Union-find | Traversal |
|---|---|---|
| Edges arrive over time | Best | Rerun each time |
| Static graph, one query | Fine | Fine |
| Need paths or distances | No | Yes |
| Group sizes, counts | Easy | One pass |
| Deleting edges | Not supported | Rerun after deleting |

### Detecting a cycle

| Graph | Tool | Why |
|-------|------|-----|
| Undirected | Union-find on the edges, or DFS tracking the arrival edge | A union that fails closes a cycle |
| Directed | DFS with three colours, or Kahn's algorithm | A back edge to a grey vertex is a cycle. Fewer emitted vertices than `n` means a cycle |
| Directed, groups of cycles | SCC | Components with more than one vertex (or a self-loop) are the cycles |
| Edges that lie on a cycle (undirected) | Bridges | Every non-bridge edge is on some cycle |

"Seen before" is not a directed-cycle test: a diamond reaches a vertex twice without a cycle.

### Kahn or DFS for topological order

Kahn is iterative and handles rounds, smallest-first and parallel scheduling with small changes. DFS reverse postorder is the better fit when you need finish times or DP in order over a DAG. Both detect cycles.

### Kosaraju or Tarjan

Same output and the same cost. Kosaraju is two passes and easy to explain. Tarjan is one pass with low-link values, and numbers components in reverse topological order.

### Bipartite check: BFS, DFS or union-find

All three answer the same question in near-linear time. BFS and DFS also give the two groups. Union-find with a mirror vertex suits streams of constraints and mixed "same" and "different" relations.

## Step 4: sanity checks before you code

1. **Direction.** Did you store both directions for undirected edges, and one for directed?
2. **Costs.** Are weights non-negative? Could they be zero? Is there a negative cycle?
3. **Disconnected input.** Does the loop start a search from every unvisited vertex?
4. **State.** If the situation includes extra information (stops left, keys held, parity), is it part of the vertex?
5. **Overflow.** Is the infinity sentinel safe to add to? Is the total cost a `long`?
6. **Depth.** Is the graph deep enough to overflow a recursive DFS?
7. **Marking.** Do you mark on enqueue (BFS) or on push (iterative DFS), not on dequeue?

## Cheat sheet

| Algorithm | Time | Needs | Answers |
|-----------|------|-------|---------|
| BFS | `V + E` | Equal costs | Distance in edges, levels, nearest source |
| DFS | `V + E` | none | Reachability, components, cycles, order |
| 0-1 BFS | `V + E` | Costs 0 or 1 | Cheapest route |
| Dijkstra | `(V + E) log V` | Non-negative costs | Cheapest route from one source |
| Bellman-Ford | `V · E` | none | Cheapest route, negative edges, `k`-edge limit, negative cycle |
| Floyd-Warshall | `V³` | Small `V` | All-pairs cheapest routes |
| Topological sort | `V + E` | Directed, acyclic | Order, rounds, DAG DP, cycle test |
| Union-find | `α(V)` per operation | Undirected | Connectivity, components, cycle-closing edge |
| Kruskal | `E log E` | Undirected, weighted | Minimum spanning tree |
| Prim | `E log V` or `V²` | Undirected, weighted | Minimum spanning tree |
| Two-colouring | `V + E` | Undirected | Bipartite test and the two groups |
| Kosaraju / Tarjan | `V + E` | Directed | Strongly connected components |
| Low-link DFS | `V + E` | Undirected | Bridges, articulation points |

## Key takeaways

- Choose by the question first, then by direction, edge costs and size.
- BFS for fewest edges, Dijkstra for non-negative costs, Bellman-Ford for negative costs or an edge limit.
- MST connects everything cheaply and ignores routes. Shortest paths minimise routes from a source.
- Use union-find for connectivity that grows over time, and traversals when you need paths.
- Directed cycles need colours or Kahn. Undirected cycles need the arrival edge or union-find.
