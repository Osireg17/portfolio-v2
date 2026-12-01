---
title: Union-Find (Disjoint Sets)
description: Incremental connectivity, redundant edges, grid islands, weighted ratios and merging groups with union by size and path halving, with an interactive trace, Java and Python.
sidebar:
  order: 17
---

Track which items belong to the same group while groups merge over time. Each group is a tree, `find` returns the group's root, and `union` joins two roots. With two small optimisations, every operation costs almost constant time, so a stream of a million connections costs about a million cheap steps.

:::note[Correctness invariant]
Each component is represented by a rooted parent forest, and two items are in the same component exactly when `find` returns the same root for both. `union` only ever links roots, and path compression only shortens paths inside one tree, so neither changes which items are in the same component.
:::

## When to recognise it

- Connections arrive over time and you must answer "are these two connected?" or "how many groups are there now?".
- An edge that joins two vertices that are already connected is the one that closes a cycle (redundant connection, valid tree).
- Items merge into groups by a shared attribute: accounts sharing an email, stones sharing a row or column, letters that can be swapped.
- Equations or relations that must be consistent: `a == b`, `a != b`, or `a / b = 2`.
- Kruskal's minimum spanning tree, which needs a fast "do these two ends already connect?" test.
- Offline problems you can process in reverse, turning deletions into insertions.

## When to use something else

- **You need the path itself or distances.** Union-find only knows that two items are connected, not how. Use [BFS or DFS](/notes/leetcode-patterns/graph-bfs-and-dfs/).
- **The graph is static and you answer one question.** A single traversal is as short and just as fast.
- **Edges are directed and direction matters.** Union-find answers undirected connectivity. For directed reachability use a traversal, or [strongly connected components](/notes/leetcode-patterns/strongly-connected-components/).
- **Edges are deleted over time.** Plain union-find cannot undo a union. Process the operations in reverse, or use a rollback variant.
- **You need components with cheapest edges.** That is a [minimum spanning tree](/notes/leetcode-patterns/minimum-spanning-trees/), which uses union-find as a tool.

## Union-find or a traversal?

| | Union-find | BFS / DFS |
|---|---|---|
| Edges arrive one at a time | Excellent: each edge is `O(α(n))` | Rerun, `O(V + E)` each time |
| Static graph, one question | Fine | Fine, often shorter |
| Count components | Keep a counter | One traversal per component |
| Detect the edge that closes a cycle | `union` returns false | Needs the parent bookkeeping |
| Shortest path, path itself | No | Yes |
| Group sizes | Store a size per root | Count per traversal |
| Memory | Two arrays of size `n` | Adjacency list plus a seen array |

## How to derive it

1. **Name the items.** If they are not already `0..n-1`, map them to ids: a grid cell becomes `row * columns + col`, a string becomes a dictionary id.
2. **Start with each item alone:** `parent[i] = i`, `size[i] = 1`.
3. **`find(x)`:** follow `parent` until `parent[x] == x`. While walking, point each visited node to its grandparent so later walks are shorter (path halving).
4. **`union(a, b)`:** find both roots. If they match, the items were already connected, so return false. Otherwise attach the root of the smaller tree under the root of the larger one, and add the sizes.
5. **Read the answer** from the return value of `union`, a component counter, or a root-keyed size.

Union by size keeps trees shallow, and path compression flattens them further. Together they make the amortised cost per operation `O(α(n))`, where `α` is the inverse Ackermann function and is below 5 for any input that fits in memory.

## Worked example

`union(0, 1)` then `union(1, 2)` puts 0, 1 and 2 in one set, so `find(0) == find(2)`. Calling `union(0, 2)` now returns `false`, because they are already connected. That `false` is how you spot a redundant edge.

## Interactive visualisation

Watch sets merge. Each node starts as its own set, union attaches the smaller tree under the bigger one, and find flattens the path it walks (path halving). A union of two nodes that already share a root returns false, which is how a redundant edge shows up. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/union-find/walkthrough.html" title="union find walkthrough" loading="lazy" allowfullscreen style="height:760px"></iframe>

## The data structure

This version also keeps a component count and answers size queries, which most problems need.

```java
static final class DSU {
    private final int[] parent, size;
    private int components;

    DSU(int n) {
        parent = new int[n];
        size = new int[n];
        components = n;
        for (int i = 0; i < n; i++) { parent[i] = i; size[i] = 1; }
    }

    int find(int x) {
        while (x != parent[x]) {
            parent[x] = parent[parent[x]];   // path halving
            x = parent[x];
        }
        return x;
    }

    boolean union(int a, int b) {
        a = find(a);
        b = find(b);
        if (a == b) return false;            // already connected: this edge closes a cycle
        if (size[a] < size[b]) { int t = a; a = b; b = t; }
        parent[b] = a;
        size[a] += size[b];
        components--;
        return true;
    }

    boolean connected(int a, int b) { return find(a) == find(b); }
    int sizeOf(int x) { return size[find(x)]; }
    int count() { return components; }
}
```

```python
class DSU:
    def __init__(self, n):
        self.parent = list(range(n))
        self.size = [1] * n
        self.components = n

    def find(self, x):
        while x != self.parent[x]:
            self.parent[x] = self.parent[self.parent[x]]     # path halving
            x = self.parent[x]
        return x

    def union(self, a, b):
        a, b = self.find(a), self.find(b)
        if a == b:
            return False                                     # already connected: this edge closes a cycle
        if self.size[a] < self.size[b]:
            a, b = b, a
        self.parent[b] = a
        self.size[a] += self.size[b]
        self.components -= 1
        return True

    def connected(self, a, b):
        return self.find(a) == self.find(b)

    def size_of(self, x):
        return self.size[self.find(x)]
```

`find` is iterative on purpose. A recursive version is shorter, but a long chain can overflow the stack before compression flattens it. Union by rank (a height bound) is an equivalent alternative to union by size. Size is more useful because you can also read each group's size.

## Variation: the edge that closes a cycle

In an undirected graph, process edges in order. The first edge whose ends are already connected closes a cycle. This is Redundant Connection: the input is a tree plus one extra edge, so it has exactly `n` vertices and `n` edges.

```java
static int[] redundant(int[][] edges) {              // vertices are 1..n, and there are n edges
    DSU d = new DSU(edges.length + 1);
    for (int[] e : edges) if (!d.union(e[0], e[1])) return e;
    return new int[0];
}
```

```python
def redundant(edges):                                # vertices are 1..n, and there are n edges
    d = DSU(len(edges) + 1)
    for a, b in edges:
        if not d.union(a, b):
            return [a, b]
    return []
```

To test whether a graph is a tree (Graph Valid Tree), check that there are exactly `n - 1` edges and every union succeeds. Number of connected components is `n` minus the number of successful unions, or just `count()`.

## Variation: grid cells as items

Give each cell the id `row * columns + col`. When a cell turns into land, union it with its land neighbours. Each successful union lowers the island count by one. This solves Number of Islands II, where land arrives one cell at a time and a fresh traversal per addition would be too slow.

```java
static List<Integer> islandsOnline(int R, int C, int[][] adds) {
    DSU d = new DSU(R * C);
    boolean[] land = new boolean[R * C];
    int count = 0;
    List<Integer> out = new ArrayList<>();
    int[][] D = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
    for (int[] p : adds) {
        int id = p[0] * C + p[1];
        if (!land[id]) {                              // a repeated cell changes nothing
            land[id] = true;
            count++;                                  // a new island, until proven joined
            for (int[] dd : D) {
                int nr = p[0] + dd[0], nc = p[1] + dd[1];
                if (nr >= 0 && nr < R && nc >= 0 && nc < C && land[nr * C + nc] && d.union(id, nr * C + nc)) count--;
            }
        }
        out.add(count);
    }
    return out;
}
```

```python
def islands_online(R, C, adds):
    d = DSU(R * C)
    land = [False] * (R * C)
    count = 0
    out = []
    for r, c in adds:
        i = r * C + c
        if not land[i]:                               # a repeated cell changes nothing
            land[i] = True
            count += 1                                # a new island, until proven joined
            for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nr, nc = r + dr, c + dc
                if 0 <= nr < R and 0 <= nc < C and land[nr * C + nc] and d.union(i, nr * C + nc):
                    count -= 1
        out.append(count)
    return out
```

## Variation: arbitrary keys

When items are strings or other labels, assign each distinct label the next free integer id, then run the integer DSU. For Accounts Merge, union each email with the first email of its account, then group emails by root.

```java
static int groups(String[][] pairs) {
    Map<String, Integer> id = new HashMap<>();
    for (String[] p : pairs) for (String s : p) id.putIfAbsent(s, id.size());
    DSU d = new DSU(id.size());
    for (String[] p : pairs) d.union(id.get(p[0]), id.get(p[1]));
    return d.count();
}
```

```python
def groups(pairs):
    ident = {}
    for p in pairs:
        for s in p:
            ident.setdefault(s, len(ident))
    d = DSU(len(ident))
    for a, b in pairs:
        d.union(ident[a], ident[b])
    return d.components
```

Two other patterns use the same trick. Most Stones Removed unions each stone's row with its column (a column is shifted by an offset so it cannot collide with a row id), and the answer is the number of stones minus the number of components. Satisfiability of Equality Equations unions every `==` first, then checks every `!=` for two letters that ended up connected.

## Variation: weighted union-find (ratios)

If each item stores its relationship to its parent, `find` can multiply the relationships along the path. For division equations, keep `w[x] = x / parent[x]`. After `find(x)`, `w[x]` is the ratio of `x` to its root, so `a / b` is `w[a] / w[b]` when both share a root.

```java
static final class Ratio {
    int[] parent; double[] w;                         // w[x] = x / parent[x]
    Ratio(int n) { parent = new int[n]; w = new double[n]; for (int i = 0; i < n; i++) { parent[i] = i; w[i] = 1.0; } }

    int find(int x) {
        if (parent[x] == x) return x;
        int root = find(parent[x]);
        w[x] *= w[parent[x]];                         // the parent now points straight at the root
        parent[x] = root;
        return root;
    }

    void union(int a, int b, double ratio) {          // a / b = ratio
        int ra = find(a), rb = find(b);
        if (ra == rb) return;
        parent[ra] = rb;
        w[ra] = ratio * w[b] / w[a];
    }

    double query(int a, int b) {
        if (find(a) != find(b)) return -1.0;          // no known relationship
        return w[a] / w[b];
    }
}
```

```python
class Ratio:
    def __init__(self, n):
        self.parent = list(range(n))
        self.w = [1.0] * n                            # w[x] = x / parent[x]

    def find(self, x):
        if self.parent[x] == x:
            return x
        root = self.find(self.parent[x])
        self.w[x] *= self.w[self.parent[x]]           # the parent now points straight at the root
        self.parent[x] = root
        return root

    def union(self, a, b, ratio):                     # a / b = ratio
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return
        self.parent[ra] = rb
        self.w[ra] = ratio * self.w[b] / self.w[a]

    def query(self, a, b):
        if self.find(a) != self.find(b):
            return -1.0                               # no known relationship
        return self.w[a] / self.w[b]
```

This version is recursive because it must combine weights on the way back up. Its depth stays small in practice with path compression, but for adversarial inputs add union by size to the code above. For Evaluate Division you can also build a graph and run a traversal, which is simpler when queries are few.

## Offline tricks

- **Reverse time.** Union-find cannot delete, but it can add. If edges or cells are removed one by one, apply all the removals first, then add them back in reverse order and answer the queries backwards. Bricks Falling When Hit works this way.
- **Sort the queries.** For "connected using only edges of weight at most `L`", sort edges and queries by limit, and union edges as the limit grows (Checking Existence of Edge Length Limited Paths).
- **Kruskal.** Sort edges by weight and union them, skipping any edge that closes a cycle. See [Minimum Spanning Trees](/notes/leetcode-patterns/minimum-spanning-trees/).

## Complexity

Initialisation is `O(n)` time and space. Each `find` or `union` is amortised `O(α(n))` with both optimisations, so `m` operations cost `O(m · α(n))`. With only one optimisation the amortised bound is `O(log n)`. Without either, a chain makes a single `find` cost `O(n)`.

## Edge cases and pitfalls

- **Union the roots, not the items.** `parent[a] = b` without calling `find` first breaks the forest.
- **Size array updated for the root only.** Read sizes with `size[find(x)]`, never `size[x]`.
- **Index offsets.** Vertices numbered from 1 need arrays of size `n + 1`. Row and column ids that share one DSU need an offset so they cannot collide.
- **Counting components.** Start the counter at `n` and subtract one on each successful union. Do not subtract on a failed one.
- **Directed edges.** Union-find ignores direction. Do not use it where `a → b` and `b → a` mean different things.
- **No delete.** Reverse the process or use a different structure.
- **Recursion depth.** A recursive `find` on a long chain overflows the stack. Prefer the iterative version unless you need weights.
- **Self-edges and repeats.** `union(a, a)` returns false. That is a cycle for the redundant-edge question, and harmless for counting.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 1971 | [Find if Path Exists in Graph](https://leetcode.com/problems/find-if-path-exists-in-graph/) | Easy | Union every edge, then ask `connected(source, destination)`. |
| Fundamentals | 547 | [Number of Provinces](https://leetcode.com/problems/number-of-provinces/) | Medium | The component counter on an adjacency-matrix input. |
| Fundamentals | 684 | [Redundant Connection](https://leetcode.com/problems/redundant-connection/) | Medium | The first `union` that returns false is the answer. |
| Intermediate | 990 | [Satisfiability of Equality Equations](https://leetcode.com/problems/satisfiability-of-equality-equations/) | Medium | Union all `==` pairs, then reject any `!=` pair that shares a root. |
| Intermediate | 721 | [Accounts Merge](https://leetcode.com/problems/accounts-merge/) | Medium | Map emails to ids, union within each account, then group by root. |
| Intermediate | 1319 | [Number of Operations to Make Network Connected](https://leetcode.com/problems/number-of-operations-to-make-network-connected/) | Medium | Components minus one is the number of cables needed, provided there are enough spare cables. |
| Intermediate | 947 | [Most Stones Removed with Same Row or Column](https://leetcode.com/problems/most-stones-removed-with-same-row-or-column/) | Medium | Treat rows and columns as the items; stones are the edges. |
| Intermediate | 1202 | [Smallest String With Swaps](https://leetcode.com/problems/smallest-string-with-swaps/) | Medium | Indices in one component can be rearranged freely, so sort each group. |
| Intermediate | 261 | [Graph Valid Tree](https://leetcode.com/problems/graph-valid-tree/) | Medium | Exactly `n - 1` edges and no failed union. |
| Advanced | 305 | [Number of Islands II](https://leetcode.com/problems/number-of-islands-ii/) | Hard | Grid cells as items, with an online island counter. |
| Advanced | 399 | [Evaluate Division](https://leetcode.com/problems/evaluate-division/) | Medium | Weighted union-find, or a weighted graph traversal. |
| Advanced | 1584 | [Min Cost to Connect All Points](https://leetcode.com/problems/min-cost-to-connect-all-points/) | Medium | Kruskal: sort all pair distances and union them. |
| Advanced | 803 | [Bricks Falling When Hit](https://leetcode.com/problems/bricks-falling-when-hit/) | Hard | Reverse time so deletions become unions, with a virtual node for the ceiling. |
| Advanced | 2092 | [Find All People With Secret](https://leetcode.com/problems/find-all-people-with-secret/) | Hard | Process meetings by time; reset people who did not end up connected to the secret holders. |
| Advanced | 685 | [Redundant Connection II](https://leetcode.com/problems/redundant-connection-ii/) | Hard | A directed variant: handle a vertex with two parents separately from a cycle. |

Problems 261 and 305 are on LeetCode Premium.

## Key takeaways

- Union-find answers "are these connected?" under a stream of merges, in almost constant time per operation.
- `union` returning false means the edge closes a cycle. Keep a counter for the number of components.
- Union by size and path halving together give the near-constant bound. Use the iterative `find`.
- Map grid cells, rows and columns, or strings to integer ids, then use the same structure.
- It cannot delete or follow direction. Reverse the operations, or use a traversal.
