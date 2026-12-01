---
title: Bipartite Graphs
description: Splitting vertices into two conflict-free groups with two-colouring by BFS, DFS and union-find, and spotting an odd cycle, with an interactive trace, Java and Python.
sidebar:
  order: 19
---

A graph is bipartite if its vertices can be split into two groups so that every edge joins one group to the other, never two vertices in the same group. In an interview this appears as a conflict question: "can these people be divided into two teams so that nobody shares a team with someone they dislike?" The answer is yes exactly when the graph contains no cycle of odd length, and the test is a two-colouring.

:::note[Correctness invariant]
During a search, every coloured vertex has the opposite colour from the vertex that discovered it, so each tree edge joins different colours. The only edges that can fail are the non-tree edges. If one joins two vertices of the same colour, then the two tree paths up to their meeting point plus that edge form a cycle of odd length, so no two-colouring exists. If no such edge appears, the colouring is valid.
:::

## When to recognise it

- Two groups, sides, teams, or colours, with a pairwise "must differ" or "cannot share" constraint.
- "Is it possible to split ... into two sets so that ...?"
- "Is there a cycle of odd length?"
- Two-colouring a map, a checkerboard pattern, alternating assignment of tasks.
- A matching problem between two distinct kinds of item (workers and jobs, rows and columns). Bipartite structure is the precondition for the matching algorithms.

## When to use something else

- **Three or more groups.** Colouring with `k ≥ 3` colours is NP-hard in general. Interview versions have extra structure, such as a bounded degree (Flower Planting With No Adjacent uses a greedy colouring because each plot has at most three neighbours).
- **The constraint is "must be the same" as well as "must differ".** Use [union-find](/notes/leetcode-patterns/union-find/) with a mirror vertex, shown below.
- **The graph is directed.** Bipartiteness is about an undirected relation. Ignore edge directions, or reconsider the problem.
- **You only need connectivity.** Use a plain [traversal](/notes/leetcode-patterns/graph-bfs-and-dfs/).

## How to derive it

1. **Make the conflict an edge.** `a` and `b` cannot share a group becomes an undirected edge `a - b`.
2. **Colour with two values** and keep `-1` for uncoloured.
3. **Start a search from every uncoloured vertex.** The graph may be disconnected, and each component is checked on its own.
4. **When you discover a new neighbour,** give it the opposite colour of the vertex you came from.
5. **When you meet a coloured neighbour,** compare. The same colour means an odd cycle: stop and report that the graph is not bipartite. A different colour is fine.
6. **If every search ends without a conflict,** the colours are the two groups.

A tree is always bipartite (colour by depth parity), and a grid graph is bipartite (colour by `(row + col) % 2`). A single self-loop is an odd cycle, so any graph with a self-loop is not bipartite. In a BFS the colour is just the parity of the distance from the start: an edge inside one BFS level connects two vertices of equal distance, which is exactly an odd cycle.

## Worked example

A square `0-1-2-3-0` is bipartite: colour 0 as A, its neighbours 1 and 3 as B, then 2 as A. Every edge joins an A to a B. Add the diagonal `0-2` and the picture breaks: 0 and 2 are both A but now share an edge, which closes a triangle, a cycle of length 3.

## Interactive visualisation

Watch BFS colour a graph. Each newly discovered vertex gets the opposite colour of the one that found it. An edge between two vertices of the same colour stops the search and marks the odd cycle. It plays on its own: pause, step, switch between Java and Python, try the examples (bipartite, odd cycle, two components), or edit the input.

<iframe class="viz" src="/notes/viz/bipartite-graphs/walkthrough.html" title="two-colouring walkthrough" loading="lazy" allowfullscreen style="height:880px"></iframe>

The code below assumes `import java.util.*;` in Java and `from collections import deque` in Python. `g` is an undirected adjacency list, as built on [Graph Fundamentals](/notes/leetcode-patterns/graph-fundamentals/).

## Two-colouring with BFS

```java
static int[] twoColor(List<List<Integer>> g) {          // returns the colours, or null if there is an odd cycle
    int n = g.size();
    int[] color = new int[n];
    Arrays.fill(color, -1);                              // -1 = not coloured yet
    for (int s = 0; s < n; s++) {
        if (color[s] != -1) continue;                    // every component needs its own start
        Deque<Integer> q = new ArrayDeque<>();
        color[s] = 0;
        q.offer(s);
        while (!q.isEmpty()) {
            int u = q.poll();
            for (int v : g.get(u)) {
                if (color[v] == -1) {
                    color[v] = 1 - color[u];             // neighbours get the opposite colour
                    q.offer(v);
                } else if (color[v] == color[u]) {
                    return null;                         // an edge inside one side: odd cycle
                }
            }
        }
    }
    return color;
}
```

```python
def two_color(g):                                        # returns the colours, or None if there is an odd cycle
    n = len(g)
    color = [-1] * n                                     # -1 = not coloured yet
    for s in range(n):
        if color[s] != -1:
            continue                                     # every component needs its own start
        color[s] = 0
        q = deque([s])
        while q:
            u = q.popleft()
            for v in g[u]:
                if color[v] == -1:
                    color[v] = 1 - color[u]              # neighbours get the opposite colour
                    q.append(v)
                elif color[v] == color[u]:
                    return None                          # an edge inside one side: odd cycle
    return color
```

`O(V + E)` time and `O(V)` space. The `color` array doubles as the "seen" array, so no separate one is needed.

## Two-colouring with DFS

DFS does the same job and is shorter when recursion depth is not a worry. Pass the colour down, and fail as soon as any call fails.

```java
static boolean dfsColor(List<List<Integer>> g, int u, int c, int[] color) {
    color[u] = c;
    for (int v : g.get(u)) {
        if (color[v] == -1) {
            if (!dfsColor(g, v, 1 - c, color)) return false;
        } else if (color[v] == c) return false;           // same colour on both ends
    }
    return true;
}

static boolean isBipartiteDfs(List<List<Integer>> g) {
    int[] color = new int[g.size()];
    Arrays.fill(color, -1);
    for (int s = 0; s < g.size(); s++)
        if (color[s] == -1 && !dfsColor(g, s, 0, color)) return false;
    return true;
}
```

```python
def is_bipartite_dfs(g):
    color = [-1] * len(g)

    def go(u, c):
        color[u] = c
        for v in g[u]:
            if color[v] == -1:
                if not go(v, 1 - c):
                    return False
            elif color[v] == c:
                return False                             # same colour on both ends
        return True

    return all(color[s] != -1 or go(s, 0) for s in range(len(g)))
```

The same recursion-depth caution applies as in [BFS and DFS](/notes/leetcode-patterns/graph-bfs-and-dfs/): a path of `10^5` vertices can overflow the call stack, so prefer the BFS version for large inputs.

## Two-colouring with union-find

Give every vertex `v` a mirror `v + n`, meaning "the other side". An edge `a - b` says that `a` is on the side opposite `b`, so union `a` with `b`'s mirror, and `a`'s mirror with `b`. If `a` and `b` ever end up in the same set, they are forced onto the same side, which is a contradiction.

```java
static boolean isBipartiteDsu(int n, int[][] edges) {
    int[] p = new int[2 * n];
    for (int i = 0; i < 2 * n; i++) p[i] = i;
    for (int[] e : edges) {
        int a = e[0], b = e[1];
        if (find(p, a) == find(p, b)) return false;       // both ends forced onto the same side
        p[find(p, a)] = find(p, b + n);                   // a joins the side opposite b
        p[find(p, a + n)] = find(p, b);                   // and a's mirror joins b's side
    }
    return true;
}

static int find(int[] p, int x) {
    while (p[x] != x) { p[x] = p[p[x]]; x = p[x]; }
    return x;
}
```

```python
def is_bipartite_dsu(n, edges):
    p = list(range(2 * n))                               # v and v + n are opposite sides

    def find(x):
        while p[x] != x:
            p[x] = p[p[x]]
            x = p[x]
        return x

    for a, b in edges:
        if find(a) == find(b):
            return False                                 # both ends forced onto the same side
        p[find(a)] = find(b + n)                         # a joins the side opposite b
        p[find(a + n)] = find(b)                         # and a's mirror joins b's side
    return True
```

This is the better choice when edges arrive one by one, or when "same side" constraints are mixed with "different side" ones (a "same" constraint unions `a` with `b` and `a + n` with `b + n`). It does not produce the groups directly, though; the BFS version does.

## Problem shape: Possible Bipartition

People are numbered `1` to `n`, and each pair in `dislikes` cannot share a group. Build the graph with `n + 1` slots (index 0 unused) and run the colouring.

```java
static boolean possibleBipartition(int n, int[][] dislikes) {
    List<List<Integer>> g = new ArrayList<>();
    for (int i = 0; i <= n; i++) g.add(new ArrayList<>());   // slot 0 is unused
    for (int[] d : dislikes) { g.get(d[0]).add(d[1]); g.get(d[1]).add(d[0]); }
    return twoColor(g) != null;
}
```

```python
def possible_bipartition(n, dislikes):
    g = [[] for _ in range(n + 1)]                           # slot 0 is unused
    for a, b in dislikes:
        g[a].append(b)
        g[b].append(a)
    return two_color(g) is not None
```

The unused slot 0 is an isolated vertex, so it gets a colour and does no harm.

## Complexity

BFS and DFS colouring are `O(V + E)` time and `O(V)` space. Union-find colouring is `O(E · α(V))` time with a structure of size `2V`.

## Edge cases and pitfalls

- **Disconnected graphs.** Start a new search from every uncoloured vertex, or you will colour only one component and miss a conflict in another.
- **Odd cycles of any length.** A triangle is the smallest. Even cycles are fine.
- **Self-loops** make a graph non-bipartite, and the same-colour check catches them (`u` is its own neighbour with the same colour).
- **Isolated vertices** are bipartite trivially. Do not skip them in the colour output.
- **Index offsets.** 1-indexed people need arrays of size `n + 1`.
- **Mixing up "bipartite" with "two-colourable by BFS level".** BFS level parity colours the graph correctly, but only the check for an edge inside a level proves it is valid.
- **Directed input.** Add each edge in both directions before colouring.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 785 | [Is Graph Bipartite?](https://leetcode.com/problems/is-graph-bipartite/) | Medium | The pure two-colouring, with several components. |
| Fundamentals | 886 | [Possible Bipartition](https://leetcode.com/problems/possible-bipartition/) | Medium | Build the graph from dislikes (1-indexed), then colour it. |
| Intermediate | 1042 | [Flower Planting With No Adjacent](https://leetcode.com/problems/flower-planting-with-no-adjacent/) | Medium | A greedy colouring with four colours when each vertex has at most three neighbours. |
| Intermediate | 990 | [Satisfiability of Equality Equations](https://leetcode.com/problems/satisfiability-of-equality-equations/) | Medium | Same-side and different-side constraints, solved with union-find rather than colouring. |
| Advanced | 2493 | [Divide Nodes Into the Maximum Number of Groups](https://leetcode.com/problems/divide-nodes-into-the-maximum-number-of-groups/) | Hard | Return -1 if any component has an odd cycle. Otherwise each component contributes its largest BFS depth over all start vertices, and the contributions add up. |

## Key takeaways

- Bipartite means two sides with every edge between them, which holds exactly when there is no odd cycle.
- Colour with BFS or DFS: a new neighbour takes the opposite colour, and a coloured neighbour with the same colour is a conflict.
- Search from every uncoloured vertex, because the graph may be disconnected.
- Union-find with a mirror vertex handles the same question when edges arrive online or constraints mix "same" and "different".
