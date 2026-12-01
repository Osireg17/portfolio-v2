---
title: Topological Sort
description: Ordering directed dependencies with Kahn's algorithm and DFS, detecting cycles, ordering by rounds and by smallest label, with an interactive trace, Java and Python.
sidebar:
  order: 15
---

Order the vertices of a directed acyclic graph (DAG) so every edge points forward. A valid order exists exactly when the graph has no directed cycle, so a topological sort is also a cycle detector. There are two standard ways to build one: Kahn's algorithm peels off vertices with no remaining prerequisites, and the DFS method reads the vertices in reverse finishing order.

:::note[Correctness invariant]
In Kahn's algorithm, a vertex's in-degree counts incoming edges from vertices not yet emitted. A vertex with in-degree zero has no unfinished prerequisite, so emitting it next can never break an edge. If the queue empties before every vertex is emitted, the vertices left over all have an unemitted predecessor, so they contain a cycle.
:::

## When to recognise it

- Prerequisites, build order, task dependencies, "A must happen before B".
- You need to know whether the dependencies contain a cycle ("can all courses be finished?").
- You need a valid order, the fewest rounds, or the earliest finish time with parallel work.
- You need to run dynamic programming over a graph, and each vertex's value depends only on its predecessors.
- Inferring an order from examples: alien dictionaries, reconstructing a sequence.

## When to use something else

- **The graph is undirected.** There is no direction to order by. For a cycle test use union-find or the DFS in [BFS and DFS](/notes/leetcode-patterns/graph-bfs-and-dfs/).
- **You only need to know about a cycle.** The colouring DFS is the shortest code and needs no in-degree array.
- **Edges have costs and you need the cheapest path.** On a DAG you can combine a topological order with one relaxation pass, but with cycles you need Dijkstra or Bellman-Ford. See [Shortest Paths](/notes/leetcode-patterns/graph-shortest-paths/).
- **You need groups of mutually dependent vertices.** Use [strongly connected components](/notes/leetcode-patterns/strongly-connected-components/), whose condensation is a DAG you can then sort.

## Kahn or DFS?

| | Kahn (BFS-style) | DFS (reverse postorder) |
|---|---|---|
| Idea | Repeatedly remove a vertex with in-degree zero | Order vertices by decreasing finish time |
| Cycle test | The output is shorter than `n` | A back edge to a grey vertex |
| Recursion | None | Recursive, so deep graphs need an explicit stack |
| Natural variations | Rounds, smallest-first, earliest start, peeling leaves | DP over the DAG, longest path in finish order |
| Output | Prerequisites appear as early as possible | Any valid order |

Reach for Kahn by default. It handles the common variations (rounds, lexicographic order, parallel scheduling) with tiny changes.

## How to derive it

1. **Name the vertices and the edge direction.** Write it as "`a → b` means `a` must come before `b`". Course Schedule gives `[course, prerequisite]`, so the edge is `prerequisite → course`. Getting this backwards is the most common bug.
2. **Count incoming edges** for every vertex. Vertices with zero are ready.
3. **Process ready vertices,** and each time one is emitted, subtract one from the in-degree of each vertex it points to. A vertex that reaches zero becomes ready.
4. **Compare the count.** If you emitted `n` vertices, the order is valid. Otherwise a cycle remains.
5. **Change the queue to change the answer.** A queue gives any valid order, a level-by-level loop gives rounds, and a min-heap gives the smallest label first.

## Worked example

Edges `0→2` and `1→2`. Vertices 0 and 1 start with in-degree 0, so emit them in either order. That drops vertex 2 to in-degree 0, so emit it last: `0, 1, 2` or `1, 0, 2`.

## Interactive visualisation

Watch Kahn's algorithm peel a dependency graph. Nodes with no unfinished prerequisites go into the queue, each one taken off the queue lowers the in-degree of the nodes it points to, and the output is a valid order. A graph with a cycle leaves nodes behind. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/topological-sort/walkthrough.html" title="topological sort walkthrough" loading="lazy" allowfullscreen style="height:760px"></iframe>

The code below assumes `import java.util.*;` in Java and `import heapq` and `from collections import deque` in Python. `g` is a directed adjacency list.

## Kahn's algorithm

```java
static int[] kahn(List<List<Integer>> g) {
    int n = g.size(), i = 0;
    int[] indeg = new int[n], order = new int[n];
    for (List<Integer> es : g) for (int v : es) indeg[v]++;
    Deque<Integer> q = new ArrayDeque<>();
    for (int v = 0; v < n; v++) if (indeg[v] == 0) q.offer(v);
    while (!q.isEmpty()) {
        int u = q.poll();
        order[i++] = u;
        for (int v : g.get(u)) if (--indeg[v] == 0) q.offer(v);
    }
    return i == n ? order : new int[0];   // fewer than n emitted means a cycle
}
```

```python
def kahn(g):
    n = len(g)
    indeg = [0] * n
    for edges in g:
        for v in edges:
            indeg[v] += 1
    q = deque(v for v in range(n) if indeg[v] == 0)
    order = []
    while q:
        u = q.popleft()
        order.append(u)
        for v in g[u]:
            indeg[v] -= 1
            if indeg[v] == 0:
                q.append(v)
    return order if len(order) == n else []   # fewer than n emitted means a cycle
```

O(V + E) time and O(V) extra space. A cycle and an empty graph both return an empty result here, so tell them apart with the vertex count when it matters.

## DFS and reverse postorder

A vertex finishes only after everything reachable from it has finished. So writing vertices in the order they finish and reversing the list puts every vertex before everything it points to. The same colouring that detects directed cycles gives the cycle check for free.

```java
static int[] dfsTopo(List<List<Integer>> g) {
    int n = g.size();
    int[] color = new int[n], order = new int[n];
    int[] pos = {n};                                       // fill the order from the back
    for (int s = 0; s < n; s++)
        if (color[s] == 0 && !visit(g, s, color, order, pos)) return new int[0];
    return order;
}

static boolean visit(List<List<Integer>> g, int u, int[] color, int[] order, int[] pos) {
    color[u] = 1;                                          // grey: on the current path
    for (int v : g.get(u)) {
        if (color[v] == 1) return false;                   // back edge: cycle
        if (color[v] == 0 && !visit(g, v, color, order, pos)) return false;
    }
    color[u] = 2;                                          // black: finished
    order[--pos[0]] = u;                                   // finish order, written from the back
    return true;
}
```

```python
def dfs_topo(g):
    n = len(g)
    color = [0] * n                      # 0 white, 1 grey (on the path), 2 black (finished)
    post = []

    def visit(u):
        color[u] = 1
        for v in g[u]:
            if color[v] == 1:
                return False             # back edge: cycle
            if color[v] == 0 and not visit(v):
                return False
        color[u] = 2
        post.append(u)                   # finish order
        return True

    for s in range(n):
        if color[s] == 0 and not visit(s):
            return []
    return post[::-1]                    # reverse postorder
```

O(V + E) time and O(V) space, plus recursion depth up to `V`. Convert to an explicit stack for very deep graphs.

## Variation: smallest label first

When the problem asks for the lexicographically smallest valid order, swap the queue for a min-heap. Among all vertices that are ready, always emit the smallest.

```java
static int[] kahnSmallest(List<List<Integer>> g) {
    int n = g.size(), i = 0;
    int[] indeg = new int[n], order = new int[n];
    for (List<Integer> es : g) for (int v : es) indeg[v]++;
    PriorityQueue<Integer> pq = new PriorityQueue<>();
    for (int v = 0; v < n; v++) if (indeg[v] == 0) pq.offer(v);
    while (!pq.isEmpty()) {
        int u = pq.poll();
        order[i++] = u;
        for (int v : g.get(u)) if (--indeg[v] == 0) pq.offer(v);
    }
    return i == n ? order : new int[0];
}
```

```python
def kahn_smallest(g):
    n = len(g)
    indeg = [0] * n
    for edges in g:
        for v in edges:
            indeg[v] += 1
    heap = [v for v in range(n) if indeg[v] == 0]
    heapq.heapify(heap)
    order = []
    while heap:
        u = heapq.heappop(heap)
        order.append(u)
        for v in g[u]:
            indeg[v] -= 1
            if indeg[v] == 0:
                heapq.heappush(heap, v)
    return order if len(order) == n else []
```

The heap makes it `O((V + E) log V)`. Greedy choice is safe here because any ready vertex can go next, and the smallest ready vertex is always the best next character of the answer.

## Variation: rounds and parallel scheduling

If every vertex takes one unit and unlimited vertices can run in parallel, the minimum number of rounds equals the length of the longest chain. Process Kahn's queue one whole level at a time and count the levels, as in Parallel Courses.

```java
static int rounds(List<List<Integer>> g) {
    int n = g.size(), done = 0, rounds = 0;
    int[] indeg = new int[n];
    for (List<Integer> es : g) for (int v : es) indeg[v]++;
    Deque<Integer> q = new ArrayDeque<>();
    for (int v = 0; v < n; v++) if (indeg[v] == 0) q.offer(v);
    while (!q.isEmpty()) {
        rounds++;                                          // everything in the queue runs together
        for (int k = q.size(); k > 0; k--) {
            int u = q.poll();
            done++;
            for (int v : g.get(u)) if (--indeg[v] == 0) q.offer(v);
        }
    }
    return done == n ? rounds : -1;                        // -1 if a cycle blocks some vertices
}
```

```python
def rounds(g):
    n = len(g)
    indeg = [0] * n
    for edges in g:
        for v in edges:
            indeg[v] += 1
    q = deque(v for v in range(n) if indeg[v] == 0)
    done = count = 0
    while q:
        count += 1                                         # everything in the queue runs together
        for _ in range(len(q)):
            u = q.popleft()
            done += 1
            for v in g[u]:
                indeg[v] -= 1
                if indeg[v] == 0:
                    q.append(v)
    return count if done == n else -1                      # -1 if a cycle blocks some vertices
```

When tasks have durations, keep `finish[v] = max over predecessors p of finish[p] + duration[v]` instead of counting levels. That is the longest path in the DAG, computed in topological order (Parallel Courses III).

## Variation: building the graph from examples

In Alien Dictionary, adjacent words in a sorted list reveal order constraints. Compare each adjacent pair and take only the first position where they differ: that gives one edge `a → b`. Later positions say nothing. A longer word before its own prefix (`abc` before `ab`) is impossible and must be rejected before building any edges.

```java
static String alien(String[] words) {
    Map<Character, Set<Character>> next = new TreeMap<>();
    Map<Character, Integer> indeg = new TreeMap<>();
    for (String w : words)
        for (char c : w.toCharArray()) { next.putIfAbsent(c, new LinkedHashSet<>()); indeg.putIfAbsent(c, 0); }
    for (int i = 0; i + 1 < words.length; i++) {
        String a = words[i], b = words[i + 1];
        if (a.length() > b.length() && a.startsWith(b)) return "";     // prefix rule violated
        for (int j = 0; j < Math.min(a.length(), b.length()); j++) {
            if (a.charAt(j) != b.charAt(j)) {
                if (next.get(a.charAt(j)).add(b.charAt(j))) indeg.merge(b.charAt(j), 1, Integer::sum);
                break;                                                  // only the first difference counts
            }
        }
    }
    Deque<Character> q = new ArrayDeque<>();
    for (var e : indeg.entrySet()) if (e.getValue() == 0) q.offer(e.getKey());
    StringBuilder sb = new StringBuilder();
    while (!q.isEmpty()) {
        char c = q.poll();
        sb.append(c);
        for (char d : next.get(c)) if (indeg.merge(d, -1, Integer::sum) == 0) q.offer(d);
    }
    return sb.length() == indeg.size() ? sb.toString() : "";           // "" if there is a cycle
}
```

```python
def alien(words):
    nxt = {c: set() for w in words for c in w}
    indeg = {c: 0 for c in nxt}
    for a, b in zip(words, words[1:]):
        if len(a) > len(b) and a.startswith(b):
            return ""                                    # prefix rule violated
        for x, y in zip(a, b):
            if x != y:
                if y not in nxt[x]:
                    nxt[x].add(y)
                    indeg[y] += 1
                break                                    # only the first difference counts
    q = deque(c for c in indeg if indeg[c] == 0)
    out = []
    while q:
        c = q.popleft()
        out.append(c)
        for d in nxt[c]:
            indeg[d] -= 1
            if indeg[d] == 0:
                q.append(d)
    return "".join(out) if len(out) == len(indeg) else ""   # "" if there is a cycle
```

Use a set for the edges, or the same pair would add to the in-degree twice and the letter would never become ready. Several orders can be valid, so tests should check constraints, not one exact string.

## Complexity

Kahn and the DFS method are `O(V + E)` time and `O(V)` space. Smallest-first adds a log factor. Building the graph from other input adds the cost of that step, such as `O(total characters)` for Alien Dictionary.

## Edge cases and pitfalls

- **Edge direction.** `[course, prerequisite]` means the edge goes from the prerequisite to the course.
- **A cycle returns an empty array,** and so does an empty graph. Tell them apart with the vertex count.
- **The order is not unique.** Compare against constraints, not against one expected list, unless the problem fixes a tie-break rule.
- **Duplicate edges** raise the in-degree twice but are also removed twice, so Kahn stays correct. Alien Dictionary needs a set, because edges are added by the first-difference rule and a repeat would otherwise count twice in the code above.
- **Isolated vertices** have in-degree zero and appear in the output. Build in-degrees for all `n` vertices, not only those named in edges.
- **Self-loop** `a → a` is a cycle: `a` never reaches in-degree zero.
- **Disconnected graphs** need no special handling in Kahn. In DFS, loop over every start vertex.
- **Prefix rule in Alien Dictionary** and letters that appear in no pair.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 207 | [Course Schedule](https://leetcode.com/problems/course-schedule/) | Medium | Cycle detection: is the emitted count equal to the number of courses? |
| Fundamentals | 210 | [Course Schedule II](https://leetcode.com/problems/course-schedule-ii/) | Medium | Return the order itself, or an empty array if a cycle blocks it. |
| Fundamentals | 2115 | [Find All Possible Recipes from Given Supplies](https://leetcode.com/problems/find-all-possible-recipes-from-given-supplies/) | Medium | Supplies are sources; a recipe becomes ready when its ingredient count drops to zero. |
| Intermediate | 802 | [Find Eventual Safe States](https://leetcode.com/problems/find-eventual-safe-states/) | Medium | Run Kahn on the reversed graph: safe vertices are those that eventually become sources. |
| Intermediate | 310 | [Minimum Height Trees](https://leetcode.com/problems/minimum-height-trees/) | Medium | Peel leaves layer by layer (Kahn on an undirected tree) until one or two centres remain. |
| Intermediate | 1462 | [Course Schedule IV](https://leetcode.com/problems/course-schedule-iv/) | Medium | Propagate prerequisite sets along a topological order, or run Floyd-Warshall. |
| Intermediate | 851 | [Loud and Rich](https://leetcode.com/problems/loud-and-rich/) | Medium | DP over a DAG: the answer for a vertex combines its richer neighbours' answers in topological order. |
| Intermediate | 1136 | [Parallel Courses](https://leetcode.com/problems/parallel-courses/) | Medium | Kahn by levels counts the semesters. |
| Advanced | 2050 | [Parallel Courses III](https://leetcode.com/problems/parallel-courses-iii/) | Hard | Longest path in a DAG with durations: `finish[v] = max(finish of prerequisites) + time[v]`. |
| Advanced | 269 | [Alien Dictionary](https://leetcode.com/problems/alien-dictionary/) | Hard | Build edges from first differing letters, reject the prefix case, then sort. |
| Advanced | 1203 | [Sort Items by Groups Respecting Dependencies](https://leetcode.com/problems/sort-items-by-groups-respecting-dependencies/) | Hard | Two topological sorts: one over groups, one over items inside each group. |
| Advanced | 1857 | [Largest Color Value in a Directed Graph](https://leetcode.com/problems/largest-color-value-in-a-directed-graph/) | Hard | Topological order plus a per-vertex count table; a cycle means the answer is -1. |

Problems 269 and 1136 are on LeetCode Premium.

## Key takeaways

- A topological order exists exactly when the graph has no directed cycle.
- Kahn's algorithm is the default: in-degree zero means ready, and a short output means a cycle.
- Direction first: write down what `a → b` means before you build the graph.
- Change the data structure to change the answer: a queue for any order, level loops for rounds, a heap for the smallest order.
- DFS reverse postorder is equivalent, and it is the better fit when you need finish times or DP over the DAG.
