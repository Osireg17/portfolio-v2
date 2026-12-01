---
title: Graph Fundamentals
description: "How to model a problem as a graph and choose a representation: adjacency lists, matrices, edge lists, grids, weights and direction, with Java and Python."
sidebar:
  order: 13
---

A graph is a set of vertices and a set of edges between them. Almost every graph problem is solved in two steps: decide what the vertices and edges are, then pick the algorithm that matches the question. Most of the work in an interview is the first step, because a problem rarely says the word "graph".

:::note[Correctness invariant]
A representation is correct when it answers "which vertices can I reach from `u` in one step?" exactly. For an undirected graph that means every edge `{a, b}` appears in both `a`'s and `b`'s neighbour list. Most wrong answers on graph problems come from a missing reverse edge or an edge in the wrong direction, not from the algorithm.
:::

## Recognise a graph problem

You are looking at a graph when the input has any of these:

- Pairs such as `[a, b]`, `edges`, `prerequisites`, `relations`, `connections`, `friendships`.
- A grid where you move between neighbouring cells.
- "States" that change by a rule: a word that changes one letter, a lock that turns one wheel, a board after one move.
- A question about reachability, a fewest-steps count, ordering with dependencies, grouping, or "is there a cycle".

If the input is a grid or a state space, you build the graph implicitly: the neighbours are computed on demand and never stored.

## The vocabulary you need

| Term | Meaning | Why it matters |
|------|---------|----------------|
| Directed | Edge `a → b` does not imply `b → a` | Dependencies and one-way roads. You store one entry per edge. |
| Undirected | Edge `{a, b}` goes both ways | Friendships and roads. You store two entries per edge. |
| Weighted | Each edge has a cost | Decides between BFS and Dijkstra. |
| Degree | Edges at a vertex. Directed graphs split this into in-degree and out-degree | In-degree zero is the starting point for topological sort. |
| Path / cycle | A walk with no repeated vertex / one that returns to its start | Cycle detection differs between directed and undirected graphs. |
| Connected component | A maximal group of vertices that can reach each other | Counting components is a frequent question. |
| DAG | Directed acyclic graph | The only graphs that have a topological order. |
| Tree | Connected and acyclic, so `n - 1` edges | Many "graph" problems are trees. A tree needs no `visited` set when you track the parent. |
| Dense / sparse | `E` close to `V²` / `E` close to `V` | Picks the representation. |

## Choosing a representation

| | Adjacency list | Adjacency matrix | Edge list |
|---|---|---|---|
| Space | O(V + E) | O(V²) | O(E) |
| Is there an edge `a → b`? | O(degree of a) | O(1) | O(E) |
| Iterate neighbours of `u` | O(degree of u) | O(V) | O(E) |
| Iterate all edges | O(V + E) | O(V²) | O(E) |
| Best for | BFS, DFS, Dijkstra, topological sort, almost everything | Dense graphs, Floyd-Warshall, constant-time edge lookup | Kruskal, Bellman-Ford, union-find |

Default to an adjacency list. Use a matrix when `V` is small (a few hundred) and you need `O(1)` edge lookups or all-pairs distances. Keep the edge list when the algorithm sorts or loops over edges and never asks for neighbours.

## Building the graph

### From an edge list

LeetCode usually gives `n` and `int[][] edges`. Convert it once, then run the algorithm on the lists.

```java
// Undirected: store both directions.
static List<List<Integer>> buildUndirected(int n, int[][] edges) {
    List<List<Integer>> g = new ArrayList<>();
    for (int i = 0; i < n; i++) g.add(new ArrayList<>());
    for (int[] e : edges) {
        g.get(e[0]).add(e[1]);
        g.get(e[1]).add(e[0]);
    }
    return g;
}

// Directed: only from -> to.
static List<List<Integer>> buildDirected(int n, int[][] edges) {
    List<List<Integer>> g = new ArrayList<>();
    for (int i = 0; i < n; i++) g.add(new ArrayList<>());
    for (int[] e : edges) g.get(e[0]).add(e[1]);
    return g;
}
```

```python
def build_undirected(n, edges):
    g = [[] for _ in range(n)]
    for a, b in edges:
        g[a].append(b)
        g[b].append(a)          # undirected: store both directions
    return g


def build_directed(n, edges):
    g = [[] for _ in range(n)]
    for a, b in edges:
        g[a].append(b)          # only from -> to
    return g
```

In Python, write `[[] for _ in range(n)]`. The shortcut `[[]] * n` makes every entry the same list.

### Weighted graphs and the matrix

For weights, store `(neighbour, weight)` pairs. A matrix needs a value for "no edge" that cannot be a real weight. Use infinity, not `0` or `-1`, because zero and negative weights are legal in some problems.

```java
record Edge(int to, int w) {}

static List<List<Edge>> buildWeighted(int n, int[][] edges, boolean directed) {
    List<List<Edge>> g = new ArrayList<>();
    for (int i = 0; i < n; i++) g.add(new ArrayList<>());
    for (int[] e : edges) {                     // e = {from, to, weight}
        g.get(e[0]).add(new Edge(e[1], e[2]));
        if (!directed) g.get(e[1]).add(new Edge(e[0], e[2]));
    }
    return g;
}

static final int INF = Integer.MAX_VALUE / 2;   // half the range, so INF + INF cannot overflow

static int[][] buildMatrix(int n, int[][] edges, boolean directed) {
    int[][] m = new int[n][n];
    for (int[] row : m) Arrays.fill(row, INF);
    for (int i = 0; i < n; i++) m[i][i] = 0;
    for (int[] e : edges) {
        m[e[0]][e[1]] = e[2];
        if (!directed) m[e[1]][e[0]] = e[2];
    }
    return m;
}
```

```python
INF = float("inf")


def build_weighted(n, edges, directed):
    g = [[] for _ in range(n)]
    for a, b, w in edges:
        g[a].append((b, w))
        if not directed:
            g[b].append((a, w))
    return g


def build_matrix(n, edges, directed):
    m = [[INF] * n for _ in range(n)]           # INF = "no edge", so weight 0 stays usable
    for i in range(n):
        m[i][i] = 0
    for a, b, w in edges:
        m[a][b] = w
        if not directed:
            m[b][a] = w
    return m
```

Java's `Integer.MAX_VALUE` plus any positive weight overflows into a negative number. Half the range leaves room for the sum of two "infinite" distances, which Floyd-Warshall computes.

### From labels, grids and matrices

Strings and arbitrary labels become dense integer ids first, so you can index arrays by vertex. Grids never get a stored graph: loop over four direction offsets and check the bounds.

```java
static Map<String, Integer> ids(String[][] pairs) {
    Map<String, Integer> id = new HashMap<>();
    for (String[] p : pairs) for (String s : p) id.putIfAbsent(s, id.size());
    return id;
}

static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};

static List<int[]> neighbours(int[][] grid, int r, int c) {
    List<int[]> out = new ArrayList<>();
    for (int[] d : DIRS) {
        int nr = r + d[0], nc = c + d[1];
        if (nr >= 0 && nr < grid.length && nc >= 0 && nc < grid[0].length)
            out.add(new int[]{nr, nc});
    }
    return out;
}
```

```python
def ids(pairs):
    ident = {}
    for p in pairs:
        for s in p:
            ident.setdefault(s, len(ident))
    return ident


DIRS = ((1, 0), (-1, 0), (0, 1), (0, -1))


def neighbours(grid, r, c):
    return [(r + dr, c + dc) for dr, dc in DIRS
            if 0 <= r + dr < len(grid) and 0 <= c + dc < len(grid[0])]
```

Add the four diagonal offsets for 8-directional movement. When the input is already an `n × n` matrix (Number of Provinces gives `isConnected[i][j] == 1`), treat it as an adjacency matrix: scanning row `i` lists the neighbours of `i` in `O(V)`.

## How to model an unfamiliar problem

1. **Name the vertices.** What is one "thing" you can be standing on? A course, a cell, a word, a pair `(cell, keys held)`.
2. **Name the edges.** What single move takes you from one vertex to another? Is it one-way or two-way? Does it cost something?
3. **Name the question.** Reachable, how many groups, fewest steps, cheapest cost, a valid order, is there a cycle.
4. **Pick the algorithm from the question and the edge costs** using the table below.
5. **Check the size.** If `V + E` is up to about `10^5`, you need `O(V + E)` or `O((V + E) log V)`. A matrix of `10^5 × 10^5` will not fit.

| Question | Edge costs | Algorithm | Page |
|----------|-----------|-----------|------|
| Can I reach it? How many groups? | None | DFS or BFS, or union-find | [BFS and DFS](/notes/leetcode-patterns/graph-bfs-and-dfs/), [Union-Find](/notes/leetcode-patterns/union-find/) |
| Fewest edges | All equal | BFS | [BFS and DFS](/notes/leetcode-patterns/graph-bfs-and-dfs/) |
| Cheapest path | Non-negative | Dijkstra (0-1 BFS if costs are 0 or 1) | [Shortest Paths](/notes/leetcode-patterns/graph-shortest-paths/) |
| Cheapest path | Negative edges, or "at most k edges" | Bellman-Ford | [Shortest Paths](/notes/leetcode-patterns/graph-shortest-paths/) |
| Distance between all pairs | Any, `V` small | Floyd-Warshall | [Shortest Paths](/notes/leetcode-patterns/graph-shortest-paths/) |
| Valid order of dependencies | Directed | Topological sort | [Topological Sort](/notes/leetcode-patterns/topological-sort/) |
| Connect everything cheaply | Undirected, weighted | Kruskal or Prim | [Minimum Spanning Trees](/notes/leetcode-patterns/minimum-spanning-trees/) |
| Two groups with no conflicts | Undirected | Two-colouring | [Bipartite Graphs](/notes/leetcode-patterns/bipartite-graphs/) |
| Mutually reachable groups | Directed | Kosaraju or Tarjan | [Strongly Connected Components](/notes/leetcode-patterns/strongly-connected-components/) |
| Edges or vertices whose removal disconnects | Undirected | Low-link DFS | [Bridges and Articulation Points](/notes/leetcode-patterns/bridges-and-articulation-points/) |

## Interactive visualisation

Watch the same edges build an adjacency list, an adjacency matrix and an edge list at once. Each step adds one edge, so you can see the undirected case write two list entries and two matrix cells, while the directed case writes one. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/graph-fundamentals/walkthrough.html" title="graph representations walkthrough" loading="lazy" allowfullscreen style="height:880px"></iframe>

## Complexity

Building an adjacency list from `E` edges is `O(V + E)` time and space. A matrix is `O(V²)` to build, even when it is mostly empty. Looking up whether one edge exists is `O(degree)` in a list and `O(1)` in a matrix.

## Common pitfalls

- **A missing reverse edge.** An undirected problem needs both directions. A directed problem needs exactly one. Check which you have before you write the loop.
- **Vertex numbering.** Some inputs are 1-indexed. Size the arrays `n + 1`, or subtract one when reading.
- **Isolated vertices.** `edges` does not list a vertex with no edges. Build the structure from `n`, never from the vertices that appear in the edge list.
- **Duplicates and self-loops.** Inputs may contain parallel edges or an edge from a vertex to itself. Decide whether they matter: they do not change reachability, but they do change degree counts, and a self-loop is a cycle in a directed graph.
- **Using `0` for no edge** in a weighted matrix. Zero can be a real weight.
- **Recursion depth.** A path graph with `10^5` vertices overflows the default Java and Python stacks in recursive DFS. Use an explicit stack, or raise the limit.
- **Labels in a hash map every step.** Convert labels to integer ids once, then use arrays.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 1971 | [Find if Path Exists in Graph](https://leetcode.com/problems/find-if-path-exists-in-graph/) | Easy | Build an undirected adjacency list from an edge list, then check reachability. |
| Fundamentals | 997 | [Find the Town Judge](https://leetcode.com/problems/find-the-town-judge/) | Easy | In-degree and out-degree on a directed graph, with no traversal. |
| Fundamentals | 1791 | [Find Center of Star Graph](https://leetcode.com/problems/find-center-of-star-graph/) | Easy | Degree reasoning: the centre is the vertex shared by every edge. |
| Intermediate | 547 | [Number of Provinces](https://leetcode.com/problems/number-of-provinces/) | Medium | The input is an adjacency matrix. Count connected components. |
| Intermediate | 1557 | [Minimum Number of Vertices to Reach All Nodes](https://leetcode.com/problems/minimum-number-of-vertices-to-reach-all-nodes/) | Medium | Vertices with in-degree zero are exactly the answer. |
| Intermediate | 133 | [Clone Graph](https://leetcode.com/problems/clone-graph/) | Medium | A graph given as node objects. Map each original node to its copy. |
| Intermediate | 1615 | [Maximum Network Rank](https://leetcode.com/problems/maximum-network-rank/) | Medium | Degrees plus an edge lookup, so a matrix or a set of edges works well. |
| Advanced | 399 | [Evaluate Division](https://leetcode.com/problems/evaluate-division/) | Medium | Variables are vertices and ratios are weighted directed edges. Multiply along a path. |
| Advanced | 2192 | [All Ancestors of a Node in a Directed Acyclic Graph](https://leetcode.com/problems/all-ancestors-of-a-node-in-a-directed-acyclic-graph/) | Medium | Reverse the edges, then traverse from each vertex, or use topological order. |

## Key takeaways

- Decide the vertices, the edges, their direction and their costs before writing code.
- An adjacency list is the default. A matrix is for small dense graphs and all-pairs problems. An edge list suits algorithms that sort edges.
- Build from `n`, store both directions only for undirected graphs, and use a safe "no edge" value.
- The question and the edge costs choose the algorithm.
