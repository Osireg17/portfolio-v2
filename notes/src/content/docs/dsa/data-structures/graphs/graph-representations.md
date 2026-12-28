---
title: Graph Representations
description: "How to store a graph in memory: adjacency list, adjacency matrix and edge list, what each costs, when each wins, with Java, Python and a step-through walkthrough."
sidebar:
  order: 1
---

A **graph** is a set of **vertices** joined by **edges**. It models anything made of things and links between them: roads between towns, friendships, tasks that depend on other tasks.

Before any graph algorithm can run, the graph has to live somewhere in memory. The layout you pick decides how fast each question is answered, and how much memory the graph takes. This page covers the three standard layouts and the cost of each.

Words used below. `V` is the number of vertices and `E` the number of edges. The **degree** of a vertex is the number of edges at it. A graph is **sparse** when `E` is closer to `V` than to `V²`, and **dense** when it is close to `V²`. Most graphs in practice are sparse.

:::note[The invariant]
Whatever the layout, it must answer one question exactly: **which vertices can I reach from `u` in one step?** In an undirected graph an edge `{a, b}` works both ways. An adjacency list records both directions, and an adjacency matrix mirrors the entry. An edge list can store the pair once, as long as a neighbour scan checks both endpoints.
:::

## At a glance

`d(u)` is the degree of vertex `u` in an undirected graph, and its out-degree (the number of outgoing edges) in a directed one. The `degree` methods below use the same convention.

| Operation | Edge list | Adjacency matrix | Adjacency list |
|-----------|-----------|------------------|----------------|
| Space | `O(E)` | `O(V²)` | `O(V + E)` |
| Add an edge | `O(1)` amortised | `O(1)` | `O(1)` amortised |
| Is there an edge `u → v`? | `O(E)` | `O(1)` | `O(d(u))` |
| List the neighbours of `u` | `O(E)` | `O(V)` | `O(d(u))` |
| Remove an edge (one copy) | `O(E)` | `O(1)` | `O(d(u))`, plus `O(d(v))` if undirected |
| Visit every edge | `O(E)` | `O(V²)` | `O(V + E)` |
| Add a vertex | `O(1)` | `O(V)` amortised, with spare room | `O(1)` |

The adjacency list is the default. The other two earn their place in specific situations, covered below.

## Three ways to store the same graph

Here is one small undirected graph:

```text
    0 --- 1
     \   /
       2 --- 3 --- 4
```

**Edge list.** Just the edges, in any order. Nothing else is stored.

```text
(0,1)  (0,2)  (1,2)  (2,3)  (3,4)
```

It is the smallest and simplest layout, and it is how graphs usually arrive as input. But "who are the neighbours of 2?" means scanning all of it.

**Adjacency list.** One list per vertex, holding that vertex's neighbours.

```text
0: 1 2
1: 0 2
2: 0 1 3
3: 2 4
4: 3
```

To visit the neighbours of `u`, read row `u`. Nothing is wasted: every entry is a real edge. This is the layout almost every traversal and shortest-path algorithm wants.

**Adjacency matrix.** A `V × V` grid where cell `(u, v)` says whether the edge `u → v` exists.

```text
    0 1 2 3 4
0   0 1 1 0 0
1   1 0 1 0 0
2   1 1 0 1 0
3   0 0 1 0 1
4   0 0 0 1 0
```

Asking about one edge is a single array read. The price is `V²` cells, however few edges there are. For an undirected graph the grid is **symmetric** (equal to its own mirror image across the diagonal), because each edge sets two cells.

For a weighted graph, the list stores `(neighbour, weight)` pairs and the matrix stores the weight in the cell. The matrix then needs a value meaning "no edge" that cannot be a real weight. Use a sentinel such as a very large number or `None`, not `0`, since a zero weight is legal.

## How the operations work

**Add an edge** is constant time in all three layouts, amortised for the two lists because an append sometimes has to grow the array and copy it. The list appends to a row (twice if the graph is undirected), the matrix sets a cell (two cells if undirected), and the edge list appends a pair.

**Edge lookup** is where they differ most. The matrix reads one cell. The list scans one row, so its cost is the degree of `u`, which is small in a sparse graph. The edge list scans everything.

**Neighbours** are the other way round. The list hands you exactly the neighbours. The matrix has to test all `V` cells of the row, and most of them are empty in a sparse graph.

Step through the walkthrough to watch both structures change together, then compare the number of entries each one looks at.

<iframe class="viz" src="/notes/viz/graph-representations/walkthrough.html" title="adjacency list and adjacency matrix walkthrough" loading="lazy" allowfullscreen style="height:860px"></iframe>

## Implementation

Both classes take the vertex count up front, number vertices `0` to `n - 1`, and support directed or undirected graphs with integer weights. Java's versions need `import java.util.*;`.

### Adjacency list

```java
final class Graph {
    record Edge(int to, int w) {}

    private final List<List<Edge>> adj = new ArrayList<>();
    private final boolean directed;
    private int edges;

    Graph(int n, boolean directed) {
        this.directed = directed;
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
    }

    int vertices() { return adj.size(); }
    int edges()    { return edges; }

    // O(1) amortised. Does not check for an existing edge, so parallel edges are allowed.
    void addEdge(int u, int v, int w) {
        adj.get(u).add(new Edge(v, w));
        if (!directed) adj.get(v).add(new Edge(u, w));
        edges++;
    }

    boolean hasEdge(int u, int v) {                     // O(degree of u)
        for (Edge e : adj.get(u))
            if (e.to() == v) return true;
        return false;
    }

    boolean removeEdge(int u, int v) {                  // removes one copy; false if absent
        if (!drop(u, v)) return false;
        if (!directed) drop(v, u);
        edges--;
        return true;
    }

    List<Edge> neighbours(int u) { return adj.get(u); } // read-only use, please
    int degree(int u)            { return adj.get(u).size(); }

    private boolean drop(int u, int v) {
        List<Edge> row = adj.get(u);
        for (int i = 0; i < row.size(); i++) {
            if (row.get(i).to() == v) { row.remove(i); return true; }
        }
        return false;
    }
}
```

```python
class Graph:
    def __init__(self, n, directed=False):
        self.adj = [[] for _ in range(n)]               # row u holds (neighbour, weight) pairs
        self.directed = directed
        self.edges = 0

    def vertices(self):
        return len(self.adj)

    def add_edge(self, u, v, w=1):                      # O(1) amortised; parallel edges are allowed
        self.adj[u].append((v, w))
        if not self.directed:
            self.adj[v].append((u, w))
        self.edges += 1

    def has_edge(self, u, v):                           # O(degree of u)
        return any(x == v for x, _ in self.adj[u])

    def remove_edge(self, u, v):                        # removes one copy; False if absent
        if not self._drop(u, v):
            return False
        if not self.directed:
            self._drop(v, u)
        self.edges -= 1
        return True

    def neighbours(self, u):
        return self.adj[u]                              # read-only use, please

    def degree(self, u):
        return len(self.adj[u])

    def _drop(self, u, v):
        row = self.adj[u]
        for i, (x, _) in enumerate(row):
            if x == v:
                del row[i]
                return True
        return False
```

### Adjacency matrix

```java
final class MatrixGraph {
    record Edge(int to, int w) {}

    private static final int NONE = Integer.MIN_VALUE;  // "no edge": zero and negative weights stay legal
    private final int[][] w;
    private final boolean directed;
    private int edges;

    MatrixGraph(int n, boolean directed) {
        this.directed = directed;
        w = new int[n][n];
        for (int[] row : w) Arrays.fill(row, NONE);
    }

    int vertices() { return w.length; }
    int edges()    { return edges; }

    // O(1). One cell per pair, so adding an existing edge just replaces its weight.
    void addEdge(int u, int v, int weight) {
        if (weight == NONE) throw new IllegalArgumentException("Integer.MIN_VALUE means no edge");
        if (w[u][v] == NONE) edges++;
        w[u][v] = weight;
        if (!directed) w[v][u] = weight;
    }

    boolean hasEdge(int u, int v) { return w[u][v] != NONE; }   // O(1)

    boolean removeEdge(int u, int v) {                  // O(1); false if absent
        if (w[u][v] == NONE) return false;
        w[u][v] = NONE;
        if (!directed) w[v][u] = NONE;
        edges--;
        return true;
    }

    List<Edge> neighbours(int u) {                      // O(V): every cell of the row is tested
        List<Edge> out = new ArrayList<>();
        for (int v = 0; v < w.length; v++)
            if (w[u][v] != NONE) out.add(new Edge(v, w[u][v]));
        return out;
    }

    int degree(int u) {                                 // an undirected self-loop counts twice
        return neighbours(u).size() + (!directed && hasEdge(u, u) ? 1 : 0);
    }
}
```

```python
class MatrixGraph:
    def __init__(self, n, directed=False):
        self.w = [[None] * n for _ in range(n)]         # None means "no edge", so 0 stays a legal weight
        self.directed = directed
        self.edges = 0

    def vertices(self):
        return len(self.w)

    def add_edge(self, u, v, weight=1):                 # O(1); one cell per pair, so it replaces
        if self.w[u][v] is None:
            self.edges += 1
        self.w[u][v] = weight
        if not self.directed:
            self.w[v][u] = weight

    def has_edge(self, u, v):                           # O(1)
        return self.w[u][v] is not None

    def remove_edge(self, u, v):                        # O(1); False if absent
        if self.w[u][v] is None:
            return False
        self.w[u][v] = None
        if not self.directed:
            self.w[v][u] = None
        self.edges -= 1
        return True

    def neighbours(self, u):                            # O(V): every cell of the row is tested
        return [(v, x) for v, x in enumerate(self.w[u]) if x is not None]

    def degree(self, u):                                # an undirected self-loop counts twice
        loop = not self.directed and self.has_edge(u, u)
        return len(self.neighbours(u)) + (1 if loop else 0)
```

Reading edges in from a list and running a search on them is on the [Graph Fundamentals](/notes/leetcode-patterns/graph-fundamentals/) pattern page, and the traversals themselves are on [Graph BFS and DFS](/notes/leetcode-patterns/graph-bfs-and-dfs/).

## Where the costs come from

**List space.** Each directed edge appears once, and each undirected edge appears twice, once under each end. Adding up every row length gives the sum of all degrees, which is `2E` for an undirected graph. This identity is sometimes called the handshake lemma. Add the `V` row headers and the total is `O(V + E)`.

**List lookup.** Row `u` has `d(u)` entries, and finding `v` may mean reading all of them. In a sparse graph `d(u)` is small, so this is usually fast. In a dense one it approaches `V`.

**Matrix space.** `V²` cells whatever the edges. A road network of 100,000 junctions has roughly 150,000 road segments, since most junctions join three roads or fewer. As a matrix that is 10 billion cells: even at one bit each it is over 1 GB, and a Java `boolean[][]` spends a byte per cell, so 10 GB. The list holds about 300,000 entries.

**Matrix scans.** The matrix makes edge lookup cheap by reserving a cell for every pair, and it pays for that on every full-row or full-grid operation. Listing neighbours is `O(V)` and visiting all edges is `O(V²)`, even in a graph with almost no edges.

Sedgewick and Wayne rule the matrix out for the large sparse graphs they study, because of this space bill. CLRS note the other side: a matrix is simpler, and for small graphs the simplicity can win. For an unweighted graph it needs only one bit per entry.

## Variations

- **Adjacency set.** Store a hash set per vertex instead of a list. Edge lookup becomes `O(1)` expected and removal is cheap, at the cost of more memory per entry and no fixed order. Use it when the algorithm asks "is there an edge" a lot.
- **Compact arrays.** For very large graphs, pack all rows into one `int[]` of neighbours plus an offset array saying where each row starts. No objects, good cache behaviour, but the graph is hard to change.
- **Implicit graphs.** A grid, a chessboard or a word ladder never needs storing. Compute the neighbours of a cell or state when you reach it.
- **Edge-centric algorithms.** Kruskal's minimum spanning tree and Bellman-Ford loop over edges and never ask for neighbours, so they keep the plain edge list.

## Edge cases and pitfalls

- **Forgetting the reverse edge.** In an undirected graph both `adj[u]` and `adj[v]` must be updated. This is the most common graph bug.
- **Isolated vertices.** If the input is only an edge list, a vertex with no edges does not appear in it. Take `n` from the problem, not from the largest label you saw.
- **Self-loops.** An undirected self-loop `(u, u)` adds two entries to row `u` in the list above, which is the usual convention (it adds 2 to the degree). In a matrix it is one cell, so `degree` has to count that cell twice.
- **Parallel edges.** The list can hold two edges between the same pair. A matrix cell cannot, so the second one overwrites the first. Check `hasEdge` first if you need a simple graph. `removeEdge` on the list removes only one copy, so after adding `(0, 1)` twice and removing it once, `hasEdge(0, 1)` is still true and `edges()` is 1. Loop until `removeEdge` returns `false` to remove them all.
- **Using `0` as "no edge".** In a weighted matrix, zero may be a real weight. Use a sentinel that cannot be one.
- **Python's `[[]] * n`.** It copies a reference, so every row is the same list. Use `[[] for _ in range(n)]`.
- **Non-numeric labels.** Map names to `0 … n - 1` with a hash map once, and keep a reverse array to turn answers back into names.
- **Changing a row while reading it.** The adjacency list's `neighbours` returns the live row, so calling `removeEdge` while looping over it can throw `ConcurrentModificationException` in Java or skip entries in Python. Loop over a copy instead. The matrix version already returns a fresh list.
- **Removing a vertex.** Neither layout supports it cheaply. Removing it and renumbering the rest takes `O(V + E)` for an adjacency list and `O(V²)` for a matrix, so mark the vertex as deleted and skip it instead.

## Which layout to pick

| Situation | Choice |
|-----------|--------|
| Traversals, shortest paths, topological sort, most problems | Adjacency list |
| Few vertices, many edges, or you ask "is there an edge" constantly | Adjacency matrix |
| All-pairs shortest paths (Floyd-Warshall) | Adjacency matrix |
| Sorting or scanning the edges, and no neighbour queries | Edge list |
| Frequent edge lookups on a large sparse graph | Adjacency sets |
| A grid or a state space | Do not store it: compute neighbours |

## In interviews

| # | Problem | What it tests |
|---|---------|---------------|
| 1971 | Find if Path Exists in Graph | Turning an edge list into an adjacency list, then searching |
| 1791 | Find Center of Star Graph | Degrees, with no need to build a graph |
| 997 | Find the Town Judge | In-degree and out-degree in a directed graph |
| 547 | Number of Provinces | The input is already an adjacency matrix |
| 133 | Clone Graph | The input is an adjacency list of objects, copied with a map |

How to recognise a graph problem, and building the graph from the input format, are on the [Graph Fundamentals](/notes/leetcode-patterns/graph-fundamentals/) pattern page.

## Key takeaways

- A graph layout must answer "who are `u`'s neighbours" exactly, with undirected edges recorded in both directions.
- The adjacency list costs `O(V + E)` and gives neighbours in `O(degree)`. It is the default.
- The adjacency matrix costs `O(V²)` and answers "is there an edge" in `O(1)`. Use it for small or dense graphs.
- The edge list is smallest, and right for algorithms that loop over edges, such as Kruskal's.
- Count what the algorithm asks for most (lookups, neighbour scans, edge scans) and pick the layout that makes that cheap.

## References

- Sedgewick and Wayne, *Algorithms*, 4th ed.: graph terms, and sparse and dense graphs, pp. 518–520; the three representations and why adjacency lists are used, p. 524; the list implementation, p. 526; the performance table for the alternatives, p. 527.
- CLRS, *Introduction to Algorithms*, 4th ed.: representations of graphs, pp. 549–552; exercises on transposing a graph and finding a universal sink, p. 553.
- Skiena, *The Algorithm Design Manual*: data structures for graphs, pp. 203–206.
