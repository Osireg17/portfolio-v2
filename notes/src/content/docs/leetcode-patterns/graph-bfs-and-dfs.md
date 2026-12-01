---
title: Graph BFS and DFS
description: Reachability, connected components, cycle detection, grids, multi-source search and unweighted shortest paths with breadth-first and depth-first traversal, with an interactive trace, Java and Python.
sidebar:
  order: 14
---

Both traversals visit every reachable vertex once. BFS goes level by level, so it finds shortest paths in unweighted graphs. DFS goes as deep as it can first, which suits reachability, exploring everything, and any question about the shape of the graph such as cycles. Almost every graph problem you meet starts as one of these two loops.

:::note[Correctness invariant]
BFS discovers vertices in non-decreasing distance from the source: when the queue holds vertices at distance `d`, every vertex at distance `d + 1` that has been discovered was reached from one of them. Mark a vertex when you enqueue it, not when you dequeue it, so it can never be queued twice. DFS explores every reachable vertex and every outgoing edge exactly once, because a vertex is marked the first time it is reached.
:::

## When to recognise it

- Reachability, connected components, flood fill, "explore everything from here" (either one).
- The fewest steps in an unweighted graph, on a grid, or in a state space such as word ladders and lock combinations (BFS).
- Several starting points spreading at the same time, such as rotting oranges or distance to the nearest gate (multi-source BFS).
- "Is there a cycle?" in a directed or an undirected graph (DFS, or the topological sort on the next page).
- Tree-like structure questions on a general graph: connectivity, parents, ancestors (DFS).

## When to use something else

- **Edges have different costs.** BFS counts edges, not cost. Use Dijkstra, or 0-1 BFS if costs are only 0 or 1. See [Shortest Paths](/notes/leetcode-patterns/graph-shortest-paths/).
- **You only need to merge groups as edges arrive** and never need paths. [Union-Find](/notes/leetcode-patterns/union-find/) is shorter and handles incremental connectivity.
- **Dependencies must be ordered.** Use [Topological Sort](/notes/leetcode-patterns/topological-sort/).
- **Negative edges, or "at most k edges".** Use Bellman-Ford.

## BFS or DFS?

| | BFS | DFS |
|---|---|---|
| Data structure | Queue | Stack, or recursion |
| Order | Closest vertices first | Follows one branch to its end |
| Fewest edges to a target | Yes, the first time it reaches the target | No |
| Memory | The widest level, up to `O(V)` | The deepest path, up to `O(V)` |
| Recursion depth problems | None | Deep graphs overflow a recursive version |
| Cycles, back edges, finish times | Awkward | Natural |
| Components, flood fill, reachability | Works | Works, usually the shortest code |

If the question contains the words "shortest", "minimum number of steps" or "nearest", reach for BFS. Otherwise either works, and DFS is usually less code.

## How to derive it

1. **Define the vertex.** A node, a grid cell, a word, or a pair like `(cell, keys held)`. If two situations need different futures, they are different vertices.
2. **Define the neighbours.** The moves available from a vertex. For a grid, loop over direction offsets and check bounds.
3. **Define "seen".** The structure that stops you revisiting a vertex: a distance array, a boolean array, or a set.
4. **Decide when to mark.** Mark on enqueue for BFS and on push for iterative DFS. Marking on dequeue lets the same vertex enter the queue many times and can blow up to `O(E)` queue entries.
5. **Decide what to record.** Distance, parent, component label, colour. That value is your answer.
6. **Handle every start.** If the graph may be disconnected, wrap the traversal in a loop over all vertices.

## Worked example

Edges `0→1`, `0→2`, `1→3` from source 0. BFS distances are `[0, 1, 1, 2]`: vertices 1 and 2 are one step away, and vertex 3 is two steps away through 1.

## Interactive visualisation

Watch a graph being explored. BFS keeps a queue and discovers nodes in order of distance, labelling each with its distance. DFS keeps a stack and goes deep first. Bold arrows mark the edge each node was discovered by. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/graph-bfs-and-dfs/walkthrough.html" title="graph bfs and dfs walkthrough" loading="lazy" allowfullscreen style="height:760px"></iframe>

The code on this page assumes `import java.util.*;` in Java and `from collections import deque` in Python. The graph `g` is an adjacency list, as built on [Graph Fundamentals](/notes/leetcode-patterns/graph-fundamentals/).

## BFS: distances from a source

```java
static int[] bfs(List<List<Integer>> g, int s) {
    int[] dist = new int[g.size()];
    Arrays.fill(dist, -1);                 // -1 = not discovered
    Deque<Integer> q = new ArrayDeque<>();
    dist[s] = 0;
    q.offer(s);
    while (!q.isEmpty()) {
        int u = q.poll();
        for (int v : g.get(u)) {
            if (dist[v] == -1) {           // first time we reach v: this is its shortest distance
                dist[v] = dist[u] + 1;
                q.offer(v);
            }
        }
    }
    return dist;
}
```

```python
def bfs(g, s):
    dist = [-1] * len(g)                   # -1 = not discovered
    dist[s] = 0
    q = deque([s])
    while q:
        u = q.popleft()
        for v in g[u]:
            if dist[v] == -1:              # first time we reach v: this is its shortest distance
                dist[v] = dist[u] + 1
                q.append(v)
    return dist
```

O(V + E) time and O(V) space. Use `ArrayDeque` in Java and `deque` in Python. Never use a `List` as a queue: removing from the front is `O(n)`.

### Recovering the path

Store each vertex's parent when you discover it, then walk back from the target. The parent array doubles as the "seen" marker.

```java
static List<Integer> path(List<List<Integer>> g, int s, int t) {
    int[] parent = new int[g.size()];
    Arrays.fill(parent, -2);               // -2 = not discovered, -1 = the source
    parent[s] = -1;
    Deque<Integer> q = new ArrayDeque<>();
    q.offer(s);
    while (!q.isEmpty() && parent[t] == -2) {
        int u = q.poll();
        for (int v : g.get(u)) {
            if (parent[v] == -2) {
                parent[v] = u;
                q.offer(v);
            }
        }
    }
    if (parent[t] == -2) return List.of();
    LinkedList<Integer> p = new LinkedList<>();
    for (int v = t; v != -1; v = parent[v]) p.addFirst(v);
    return p;
}
```

```python
def path(g, s, t):
    parent = [-2] * len(g)                 # -2 = not discovered, -1 = the source
    parent[s] = -1
    q = deque([s])
    while q and parent[t] == -2:
        u = q.popleft()
        for v in g[u]:
            if parent[v] == -2:
                parent[v] = u
                q.append(v)
    if parent[t] == -2:
        return []
    p = []
    v = t
    while v != -1:
        p.append(v)
        v = parent[v]
    return p[::-1]
```

## DFS: reachability and order

An explicit stack avoids recursion limits, and answers reachability. It does not visit in the same order as recursive DFS, so use the recursive form (or keep an iterator per stack frame) when the order or the finishing time matters.

```java
static boolean[] reachable(List<List<Integer>> g, int s) {
    boolean[] seen = new boolean[g.size()];
    Deque<Integer> stack = new ArrayDeque<>();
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

static void dfs(List<List<Integer>> g, int u, boolean[] seen, List<Integer> order) {
    seen[u] = true;
    order.add(u);                          // preorder: record on the way down
    for (int v : g.get(u)) if (!seen[v]) dfs(g, v, seen, order);
}
```

```python
def reachable(g, s):
    seen = [False] * len(g)
    seen[s] = True
    stack = [s]
    while stack:
        u = stack.pop()
        for v in g[u]:
            if not seen[v]:
                seen[v] = True
                stack.append(v)
    return seen


def dfs(g, u, seen, order):
    seen[u] = True
    order.append(u)                        # preorder: record on the way down
    for v in g[u]:
        if not seen[v]:
            dfs(g, v, seen, order)
```

Python stops at about 1,000 nested calls by default. For a graph with long paths, use the stack version, or raise the limit with `sys.setrecursionlimit` and accept the risk of a crash on very deep inputs. Java's default stack handles roughly ten thousand frames.

## Connected components

Start a new traversal from every vertex that has no label yet. The number of traversals started is the number of components.

```java
static int[] components(List<List<Integer>> g) {
    int n = g.size(), c = 0;
    int[] comp = new int[n];
    Arrays.fill(comp, -1);
    for (int s = 0; s < n; s++) {
        if (comp[s] != -1) continue;       // already part of an earlier component
        Deque<Integer> st = new ArrayDeque<>();
        comp[s] = c;
        st.push(s);
        while (!st.isEmpty()) {
            int u = st.pop();
            for (int v : g.get(u)) {
                if (comp[v] == -1) {
                    comp[v] = c;
                    st.push(v);
                }
            }
        }
        c++;
    }
    return comp;                           // comp[i] == comp[j] exactly when i and j are connected
}
```

```python
def components(g):
    comp = [-1] * len(g)
    c = 0
    for s in range(len(g)):
        if comp[s] != -1:                  # already part of an earlier component
            continue
        comp[s] = c
        stack = [s]
        while stack:
            u = stack.pop()
            for v in g[u]:
                if comp[v] == -1:
                    comp[v] = c
                    stack.append(v)
        c += 1
    return comp                            # comp[i] == comp[j] exactly when i and j are connected
```

This is for undirected graphs. In a directed graph the same loop finds weakly connected groups only if you add reverse edges. Mutually reachable groups are [strongly connected components](/notes/leetcode-patterns/strongly-connected-components/).

## Cycle detection

The two kinds of graph need different tests.

**Undirected.** Every edge is stored twice, so "I can see a seen neighbour" is not a cycle: the neighbour might be the vertex you just came from. Track the edge you arrived by, not the parent vertex, so two parallel edges between the same pair are correctly reported as a cycle.

```java
static boolean hasCycleUndirected(int n, int[][] edges) {
    List<List<int[]>> g = new ArrayList<>();
    for (int i = 0; i < n; i++) g.add(new ArrayList<>());
    for (int i = 0; i < edges.length; i++) {          // each neighbour carries its edge id
        g.get(edges[i][0]).add(new int[]{edges[i][1], i});
        g.get(edges[i][1]).add(new int[]{edges[i][0], i});
    }
    boolean[] seen = new boolean[n];
    for (int s = 0; s < n; s++) {
        if (seen[s]) continue;
        Deque<int[]> st = new ArrayDeque<>();          // {vertex, edge used to arrive}
        seen[s] = true;
        st.push(new int[]{s, -1});
        while (!st.isEmpty()) {
            int[] cur = st.pop();
            for (int[] nb : g.get(cur[0])) {
                if (nb[1] == cur[1]) continue;         // do not walk back along the same edge
                if (seen[nb[0]]) return true;          // reached a seen vertex another way
                seen[nb[0]] = true;
                st.push(new int[]{nb[0], nb[1]});
            }
        }
    }
    return false;
}
```

```python
def has_cycle_undirected(n, edges):
    g = [[] for _ in range(n)]
    for i, (a, b) in enumerate(edges):                 # each neighbour carries its edge id
        g[a].append((b, i))
        g[b].append((a, i))
    seen = [False] * n
    for s in range(n):
        if seen[s]:
            continue
        seen[s] = True
        stack = [(s, -1)]                              # (vertex, edge used to arrive)
        while stack:
            u, via = stack.pop()
            for v, eid in g[u]:
                if eid == via:
                    continue                           # do not walk back along the same edge
                if seen[v]:
                    return True                        # reached a seen vertex another way
                seen[v] = True
                stack.append((v, eid))
    return False
```

A shorter test: a forest with `c` components over `n` vertices has exactly `n - c` edges, so a cycle exists exactly when there are more edges than that. If the problem only needs yes or no, union-find on the edges is shorter still.

**Directed.** Reaching a seen vertex is not enough, because a diamond (`a→b`, `a→c`, `b→d`, `c→d`) reaches `d` twice without a cycle. A cycle exists exactly when DFS meets a vertex that is still on the current path. Colour vertices white (new), grey (on the current path) and black (finished). An edge to a grey vertex is a back edge, which closes a cycle.

```java
static boolean hasCycleDirected(List<List<Integer>> g) {
    int[] color = new int[g.size()];                   // 0 white, 1 grey, 2 black
    for (int s = 0; s < g.size(); s++)
        if (color[s] == 0 && visit(g, s, color)) return true;
    return false;
}

static boolean visit(List<List<Integer>> g, int u, int[] color) {
    color[u] = 1;
    for (int v : g.get(u)) {
        if (color[v] == 1) return true;                // back edge to an ancestor
        if (color[v] == 0 && visit(g, v, color)) return true;
    }
    color[u] = 2;                                      // finished: no cycle through u
    return false;
}
```

```python
def has_cycle_directed(g):
    color = [0] * len(g)                               # 0 white, 1 grey (on the path), 2 black

    def visit(u):
        color[u] = 1
        for v in g[u]:
            if color[v] == 1:
                return True                            # back edge to an ancestor
            if color[v] == 0 and visit(v):
                return True
        color[u] = 2                                   # finished: no cycle through u
        return False

    return any(color[s] == 0 and visit(s) for s in range(len(g)))
```

Kahn's algorithm on the [topological sort page](/notes/leetcode-patterns/topological-sort/) detects directed cycles without recursion.

## Grids

A grid is an implicit graph: each cell is a vertex and its neighbours are computed from direction offsets. Flood fill counts connected regions.

```java
static int islands(char[][] grid) {
    int R = grid.length, C = grid[0].length, count = 0;
    boolean[][] seen = new boolean[R][C];
    int[][] D = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
    for (int r = 0; r < R; r++)
        for (int c = 0; c < C; c++) {
            if (grid[r][c] != '1' || seen[r][c]) continue;
            count++;                                   // a new region starts here
            Deque<int[]> st = new ArrayDeque<>();
            seen[r][c] = true;
            st.push(new int[]{r, c});
            while (!st.isEmpty()) {
                int[] p = st.pop();
                for (int[] d : D) {
                    int nr = p[0] + d[0], nc = p[1] + d[1];
                    if (nr >= 0 && nr < R && nc >= 0 && nc < C && grid[nr][nc] == '1' && !seen[nr][nc]) {
                        seen[nr][nc] = true;
                        st.push(new int[]{nr, nc});
                    }
                }
            }
        }
    return count;
}
```

```python
DIRS4 = ((1, 0), (-1, 0), (0, 1), (0, -1))


def islands(grid):
    R, C = len(grid), len(grid[0])
    seen = [[False] * C for _ in range(R)]
    count = 0
    for r in range(R):
        for c in range(C):
            if grid[r][c] != '1' or seen[r][c]:
                continue
            count += 1                                 # a new region starts here
            seen[r][c] = True
            stack = [(r, c)]
            while stack:
                pr, pc = stack.pop()
                for dr, dc in DIRS4:
                    nr, nc = pr + dr, pc + dc
                    if 0 <= nr < R and 0 <= nc < C and grid[nr][nc] == '1' and not seen[nr][nc]:
                        seen[nr][nc] = True
                        stack.append((nr, nc))
    return count
```

Using a separate `seen` array leaves the input unchanged. Many solutions overwrite `'1'` with `'0'` to save the array; that is fine unless the caller needs the grid afterwards.

For the fewest steps through a grid, use BFS with a distance array. This version moves in all eight directions, as in Shortest Path in Binary Matrix, and counts cells on the path.

```java
static int shortestPathBinaryMatrix(int[][] grid) {
    int n = grid.length;
    if (grid[0][0] == 1 || grid[n - 1][n - 1] == 1) return -1;
    int[][] dist = new int[n][n];
    for (int[] row : dist) Arrays.fill(row, -1);
    Deque<int[]> q = new ArrayDeque<>();
    dist[0][0] = 1;
    q.offer(new int[]{0, 0});
    while (!q.isEmpty()) {
        int[] p = q.poll();
        if (p[0] == n - 1 && p[1] == n - 1) return dist[p[0]][p[1]];
        for (int dr = -1; dr <= 1; dr++)
            for (int dc = -1; dc <= 1; dc++) {
                int nr = p[0] + dr, nc = p[1] + dc;
                if (nr >= 0 && nr < n && nc >= 0 && nc < n && grid[nr][nc] == 0 && dist[nr][nc] == -1) {
                    dist[nr][nc] = dist[p[0]][p[1]] + 1;
                    q.offer(new int[]{nr, nc});
                }
            }
    }
    return -1;
}
```

```python
def shortest_path_binary_matrix(grid):
    n = len(grid)
    if grid[0][0] == 1 or grid[n - 1][n - 1] == 1:
        return -1
    dist = [[-1] * n for _ in range(n)]
    dist[0][0] = 1
    q = deque([(0, 0)])
    while q:
        r, c = q.popleft()
        if (r, c) == (n - 1, n - 1):
            return dist[r][c]
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                nr, nc = r + dr, c + dc
                if 0 <= nr < n and 0 <= nc < n and grid[nr][nc] == 0 and dist[nr][nc] == -1:
                    dist[nr][nc] = dist[r][c] + 1
                    q.append((nr, nc))
    return -1
```

## Multi-source BFS

When many vertices start at distance zero, put all of them in the queue before the loop begins. The frontier then spreads from every source at once, so each vertex gets its distance to the nearest source. Process the queue one level at a time to count rounds, as in Rotting Oranges, where each level is one minute.

```java
static int orangesRotting(int[][] grid) {
    int R = grid.length, C = grid[0].length, fresh = 0, minutes = 0;
    int[][] g = new int[R][];
    for (int i = 0; i < R; i++) g[i] = grid[i].clone();
    Deque<int[]> q = new ArrayDeque<>();
    for (int r = 0; r < R; r++)
        for (int c = 0; c < C; c++) {
            if (g[r][c] == 2) q.offer(new int[]{r, c});      // every rotten orange is a source
            else if (g[r][c] == 1) fresh++;
        }
    int[][] D = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
    while (!q.isEmpty() && fresh > 0) {
        for (int k = q.size(); k > 0; k--) {                // one full level = one minute
            int[] p = q.poll();
            for (int[] d : D) {
                int nr = p[0] + d[0], nc = p[1] + d[1];
                if (nr >= 0 && nr < R && nc >= 0 && nc < C && g[nr][nc] == 1) {
                    g[nr][nc] = 2;
                    fresh--;
                    q.offer(new int[]{nr, nc});
                }
            }
        }
        minutes++;
    }
    return fresh == 0 ? minutes : -1;                       // -1 if some orange can never rot
}
```

```python
def oranges_rotting(grid):
    R, C = len(grid), len(grid[0])
    g = [row[:] for row in grid]
    q = deque((r, c) for r in range(R) for c in range(C) if g[r][c] == 2)   # every rotten orange is a source
    fresh = sum(row.count(1) for row in g)
    minutes = 0
    while q and fresh:
        for _ in range(len(q)):                             # one full level = one minute
            r, c = q.popleft()
            for dr, dc in DIRS4:
                nr, nc = r + dr, c + dc
                if 0 <= nr < R and 0 <= nc < C and g[nr][nc] == 1:
                    g[nr][nc] = 2
                    fresh -= 1
                    q.append((nr, nc))
        minutes += 1
    return minutes if fresh == 0 else -1                    # -1 if some orange can never rot
```

The loop ends as soon as no fresh orange remains, so the answer is the minute when the last one rots, not one more.

## BFS over an implicit state graph

Some problems never give you a graph. Each state is a vertex, each legal move is an edge, and BFS finds the fewest moves. In Word Ladder the states are words and a move changes one letter. The queue, the seen set and the level counter are the same as before.

```java
static int ladder(String begin, String end, List<String> words) {
    Set<String> dict = new HashSet<>(words);
    if (!dict.contains(end)) return 0;
    Deque<String> q = new ArrayDeque<>();
    Set<String> seen = new HashSet<>(List.of(begin));
    q.offer(begin);
    int steps = 1;                                     // count words on the path, including begin
    while (!q.isEmpty()) {
        for (int k = q.size(); k > 0; k--) {
            String w = q.poll();
            if (w.equals(end)) return steps;
            char[] cs = w.toCharArray();
            for (int i = 0; i < cs.length; i++) {
                char old = cs[i];
                for (char ch = 'a'; ch <= 'z'; ch++) {
                    if (ch == old) continue;
                    cs[i] = ch;
                    String nx = new String(cs);
                    if (dict.contains(nx) && seen.add(nx)) q.offer(nx);
                }
                cs[i] = old;
            }
        }
        steps++;
    }
    return 0;
}
```

```python
def ladder(begin, end, words):
    dictionary = set(words)
    if end not in dictionary:
        return 0
    q = deque([begin])
    seen = {begin}
    steps = 1                                          # count words on the path, including begin
    while q:
        for _ in range(len(q)):
            w = q.popleft()
            if w == end:
                return steps
            for i in range(len(w)):
                for ch in "abcdefghijklmnopqrstuvwxyz":
                    nx = w[:i] + ch + w[i + 1:]
                    if nx != w and nx in dictionary and nx not in seen:
                        seen.add(nx)
                        q.append(nx)
        steps += 1
    return 0
```

With `W` words of length `L`, this does `O(W · L · 26)` neighbour generations, each costing `O(L)` to build and hash the string. When extra information decides the future (keys collected, obstacles removed), put it in the state: the vertex becomes `(row, col, keys)`, and the seen set is keyed on all three.

## Complexity

BFS and DFS on an adjacency list take `O(V + E)` time and `O(V)` space. On a grid of `R × C` cells that is `O(R · C)`. On an adjacency matrix, finding the neighbours of one vertex costs `O(V)`, so the traversal is `O(V²)`. The undirected cycle test and the component loop add nothing beyond one extra pass. Word Ladder is larger because each state has many neighbours, as shown above.

## Edge cases and pitfalls

- **Disconnected graphs.** One traversal only reaches one component. Loop over every start vertex when the question is about the whole graph.
- **Marking on dequeue.** The same vertex is queued repeatedly. Mark on enqueue.
- **Self-loops and parallel edges.** A self-loop is a cycle. In an undirected graph, compare edge ids, not parents, if parallel edges are possible.
- **Directed versus undirected cycle tests.** "Seen before" is correct for undirected graphs only when you exclude the edge you arrived by. For directed graphs you need the "on the current path" state.
- **Recursion depth.** A path of `10^5` vertices overflows a recursive DFS in both languages. Use an explicit stack.
- **BFS does not solve weighted shortest paths.** A cheaper route with more edges is never found.
- **Counting the answer.** Decide whether distance counts edges or cells. Shortest Path in Binary Matrix counts cells, so the start has distance 1.
- **Grid bounds.** Check the row and column ranges before reading `grid[nr][nc]`.
- **Modifying the input.** Overwriting grid cells to mark them as seen is convenient but changes the caller's data.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 733 | [Flood Fill](https://leetcode.com/problems/flood-fill/) | Easy | The simplest grid DFS or BFS: spread a colour from one cell. |
| Fundamentals | 463 | [Island Perimeter](https://leetcode.com/problems/island-perimeter/) | Easy | Counting edges between land and water cells; no traversal is needed. |
| Fundamentals | 200 | [Number of Islands](https://leetcode.com/problems/number-of-islands/) | Medium | Connected components on a grid: one traversal per unlabelled land cell. |
| Fundamentals | 695 | [Max Area of Island](https://leetcode.com/problems/max-area-of-island/) | Medium | Components again, but record each component's size. |
| Intermediate | 133 | [Clone Graph](https://leetcode.com/problems/clone-graph/) | Medium | Traverse and keep a map from original to copy, which doubles as the seen set. |
| Intermediate | 1091 | [Shortest Path in Binary Matrix](https://leetcode.com/problems/shortest-path-in-binary-matrix/) | Medium | BFS on a grid with eight directions; the distance counts cells. |
| Intermediate | 994 | [Rotting Oranges](https://leetcode.com/problems/rotting-oranges/) | Medium | Multi-source BFS counted by level. |
| Intermediate | 542 | [01 Matrix](https://leetcode.com/problems/01-matrix/) | Medium | Multi-source BFS from every zero gives every cell's nearest-zero distance. |
| Intermediate | 417 | [Pacific Atlantic Water Flow](https://leetcode.com/problems/pacific-atlantic-water-flow/) | Medium | Search backwards from each ocean, then intersect the two reachable sets. |
| Intermediate | 130 | [Surrounded Regions](https://leetcode.com/problems/surrounded-regions/) | Medium | Flood from the border to mark what survives, then flip the rest. |
| Intermediate | 207 | [Course Schedule](https://leetcode.com/problems/course-schedule/) | Medium | Directed cycle detection with three colours, or Kahn's algorithm. |
| Intermediate | 752 | [Open the Lock](https://leetcode.com/problems/open-the-lock/) | Medium | BFS over an implicit state graph with dead-end states to avoid. |
| Advanced | 127 | [Word Ladder](https://leetcode.com/problems/word-ladder/) | Hard | State-space BFS where neighbours are generated, not stored. |
| Advanced | 934 | [Shortest Bridge](https://leetcode.com/problems/shortest-bridge/) | Medium | DFS to find and label one island, then multi-source BFS from it to reach the other. |
| Advanced | 1293 | [Shortest Path in a Grid with Obstacles Elimination](https://leetcode.com/problems/shortest-path-in-a-grid-with-obstacles-elimination/) | Hard | The state is `(row, col, removals left)`, so the graph is three-dimensional. |
| Advanced | 847 | [Shortest Path Visiting All Nodes](https://leetcode.com/problems/shortest-path-visiting-all-nodes/) | Hard | BFS over `(node, bitmask of visited nodes)`, starting from every node at once. |

## Key takeaways

- BFS gives fewest edges because it discovers vertices in order of distance. Mark when you enqueue.
- DFS is the right tool for components, reachability and cycles. Use three colours for directed cycles and the arrival edge for undirected ones.
- A grid is a graph with computed neighbours. Many problems are a state graph: put everything that changes the future into the state.
- Start many sources in the queue at once for nearest-source problems.
- If edges have costs, switch to Dijkstra.
