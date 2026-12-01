---
title: Strongly Connected Components
description: Grouping directed-graph vertices that can all reach each other with Kosaraju's and Tarjan's algorithms, the condensation DAG and low-link values, with an interactive trace, Java and Python.
sidebar:
  order: 20
---

In a directed graph, two vertices are in the same strongly connected component (SCC) when each can reach the other. The components partition the vertices, and if you collapse each component into a single node the result has no cycles: it is a directed acyclic graph called the condensation. SCCs let you reduce a messy directed graph with cycles to a DAG you can sort, count or run dynamic programming on.

This is mainly reference material for interviews. It appears directly only occasionally, but it is the clean answer to "what is the structure of cycles in a directed graph?", and its ideas (low-link values, finishing order) come back in other problems.

:::note[Correctness invariant]
Kosaraju: the vertex with the latest finishing time in a depth-first search always lies in a source component of the condensation. Searching the reversed graph from it can only reach vertices of its own component, because every edge leaving a source component in the original graph now points into it. Peel off that component, take the next-latest finisher, and repeat.

Tarjan: `low[u]` is the smallest discovery index reachable from `u`'s DFS subtree using at most one edge back to a vertex still on the stack. A vertex with `low[u] == idx[u]` cannot reach anything discovered before it, so it is the root of its component, and everything above it on the stack belongs with it.
:::

## When to recognise it

- Directed edges and the words "mutually reachable", "can reach each other", "cycle groups", "closed groups".
- "Minimum number of starting points / edges to add so everything is reachable" in a directed graph with cycles.
- A directed graph with cycles where you want to run a DAG algorithm (topological order, longest path, counting paths).
- Dependency groups that must be processed together (mutually recursive functions, circular imports).
- 2-SAT feasibility checks (reference only).

## When to use something else

- **The graph is undirected.** Components are plain [connected components](/notes/leetcode-patterns/graph-bfs-and-dfs/), and a traversal is enough. For bridges and cut vertices see [Bridges and Articulation Points](/notes/leetcode-patterns/bridges-and-articulation-points/).
- **You only need to know whether a cycle exists.** Three-colour DFS or Kahn's algorithm is simpler. See [Topological Sort](/notes/leetcode-patterns/topological-sort/).
- **The graph is already a DAG.** Every vertex is its own component, so skip this.
- **Each vertex has at most one outgoing edge** (a functional graph). The cycles are the only non-trivial components, and walking from each vertex with a state array finds them with less code.

## Kosaraju or Tarjan?

| | Kosaraju | Tarjan |
|---|---|---|
| Passes | Two DFS passes, one on `g` and one on the reversed graph | One DFS pass |
| Extra structures | The reversed graph, a finishing-order list | Discovery index, low-link array, stack |
| Complexity | `O(V + E)` | `O(V + E)` |
| Component numbering | Topological order of the condensation (sources first) | Reverse topological order (sinks first) |
| Easier to | Explain and remember | Write in one function and run on large graphs |
| Interview choice | When you want the idea to be obvious | When you want one pass or reverse topological order |

Both give the same partition. Pick the one you can reproduce from memory, and say the key sentence out loud: Kosaraju relies on finishing order, Tarjan relies on low-link values.

## How to derive it

**Kosaraju.**

1. Run DFS on `g` from every unvisited vertex, appending each vertex to a list when it finishes.
2. Build the reversed graph (every edge flipped).
3. Process vertices in reverse order of finishing. For each one that has no component yet, run DFS on the reversed graph and label everything it reaches with a new component id.
4. Why it works: reversing all edges leaves the components unchanged but reverses the direction of edges between them. The first vertex taken is in a source component of the original, which is a sink in the reversed graph, so its DFS cannot escape.

**Tarjan.**

1. Give each vertex a discovery index when first visited, and start `low` equal to it. Push it on a stack.
2. For each edge `u → v`: if `v` is new, recurse and then `low[u] = min(low[u], low[v])`. If `v` is on the stack, `low[u] = min(low[u], idx[v])`. If `v` is already finished and off the stack, ignore it, because it belongs to a completed component.
3. When a vertex finishes with `low[u] == idx[u]`, pop the stack down to `u`. Those vertices form one component.

## Worked example

Edges `0→1`, `1→2`, `2→0`, `2→3`, `3→4`, `4→3`. Vertices `0, 1, 2` form a cycle, so they are one component. Vertices `3` and `4` form another. The only edge between components is `2→3`, so the condensation is a single edge from `{0, 1, 2}` to `{3, 4}`. Tarjan finishes `{3, 4}` first, so it numbers that component 0 and `{0, 1, 2}` component 1: reverse topological order.

## Interactive visualisation

Watch Tarjan's algorithm. Each vertex shows its discovery index and its low-link value. The stack holds vertices whose component is not finished. When a vertex finishes with `low == index`, the stack pops down to it and those vertices become one component. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/strongly-connected-components/walkthrough.html" title="strongly connected components walkthrough" loading="lazy" allowfullscreen style="height:900px"></iframe>

The code below assumes `import java.util.*;` in Java. `g` is a directed adjacency list. Both implementations are recursive, which is the clearest form. See the pitfalls for deep graphs.

## Kosaraju's algorithm

```java
static int[] kosaraju(List<List<Integer>> g) {
    int n = g.size();
    boolean[] seen = new boolean[n];
    int[] order = new int[n];
    int[] pos = {0};
    for (int s = 0; s < n; s++) if (!seen[s]) finish(g, s, seen, order, pos);

    List<List<Integer>> rev = new ArrayList<>();           // the reversed graph
    for (int i = 0; i < n; i++) rev.add(new ArrayList<>());
    for (int u = 0; u < n; u++) for (int v : g.get(u)) rev.get(v).add(u);

    int[] comp = new int[n];
    Arrays.fill(comp, -1);
    int c = 0;
    for (int i = n - 1; i >= 0; i--) {                     // latest finisher first
        int s = order[i];
        if (comp[s] == -1) assign(rev, s, c++, comp);
    }
    return comp;
}

static void finish(List<List<Integer>> g, int u, boolean[] seen, int[] order, int[] pos) {
    seen[u] = true;
    for (int v : g.get(u)) if (!seen[v]) finish(g, v, seen, order, pos);
    order[pos[0]++] = u;                                   // u finishes after everything it reaches
}

static void assign(List<List<Integer>> rev, int u, int c, int[] comp) {
    comp[u] = c;
    for (int v : rev.get(u)) if (comp[v] == -1) assign(rev, v, c, comp);
}
```

```python
def kosaraju(g):
    n = len(g)
    seen = [False] * n
    order = []

    def finish(u):
        seen[u] = True
        for v in g[u]:
            if not seen[v]:
                finish(v)
        order.append(u)                      # u finishes after everything it reaches

    for s in range(n):
        if not seen[s]:
            finish(s)

    rev = [[] for _ in range(n)]             # the reversed graph
    for u in range(n):
        for v in g[u]:
            rev[v].append(u)

    comp = [-1] * n

    def assign(u, c):
        comp[u] = c
        for v in rev[u]:
            if comp[v] == -1:
                assign(v, c)

    c = 0
    for s in reversed(order):                # latest finisher first
        if comp[s] == -1:
            assign(s, c)
            c += 1
    return comp
```

`O(V + E)` time and space. The labels come out in topological order of the condensation: for every edge between two different components `u → v`, `comp[u] < comp[v]`.

## Tarjan's algorithm

```java
static final class Tarjan {
    private final List<List<Integer>> g;
    private final int[] idx, low, comp;
    private final boolean[] onStack;
    private final Deque<Integer> stack = new ArrayDeque<>();
    private int counter = 0, count = 0;

    Tarjan(List<List<Integer>> g) {
        this.g = g;
        int n = g.size();
        idx = new int[n]; low = new int[n]; comp = new int[n]; onStack = new boolean[n];
        Arrays.fill(idx, -1);                              // -1 = not discovered
        Arrays.fill(comp, -1);
    }

    int[] run() {
        for (int s = 0; s < g.size(); s++) if (idx[s] == -1) strong(s);
        return comp;
    }

    private void strong(int u) {
        idx[u] = low[u] = counter++;
        stack.push(u);
        onStack[u] = true;
        for (int v : g.get(u)) {
            if (idx[v] == -1) {
                strong(v);
                low[u] = Math.min(low[u], low[v]);         // v's subtree can reach something earlier
            } else if (onStack[v]) {
                low[u] = Math.min(low[u], idx[v]);         // back edge into the current component
            }
        }
        if (low[u] == idx[u]) {                            // u is the root of a component
            int v;
            do {
                v = stack.pop();
                onStack[v] = false;
                comp[v] = count;
            } while (v != u);
            count++;
        }
    }
}
```

```python
def tarjan(g):
    n = len(g)
    idx = [-1] * n                           # -1 = not discovered
    low = [0] * n
    comp = [-1] * n
    on_stack = [False] * n
    stack = []
    counter = [0, 0]                         # [next index, next component id]

    def strong(u):
        idx[u] = low[u] = counter[0]
        counter[0] += 1
        stack.append(u)
        on_stack[u] = True
        for v in g[u]:
            if idx[v] == -1:
                strong(v)
                low[u] = min(low[u], low[v]) # v's subtree can reach something earlier
            elif on_stack[v]:
                low[u] = min(low[u], idx[v]) # back edge into the current component
        if low[u] == idx[u]:                 # u is the root of a component
            while True:
                v = stack.pop()
                on_stack[v] = False
                comp[v] = counter[1]
                if v == u:
                    break
            counter[1] += 1

    for s in range(n):
        if idx[s] == -1:
            strong(s)
    return comp
```

`O(V + E)` time and `O(V)` space. Components are numbered in reverse topological order: for every edge `u → v` between components, `comp[u] > comp[v]`. The `onStack` check is essential: an edge to a vertex whose component is already complete must be ignored, or two separate components would be merged.

## Using the condensation

Once every vertex has a component id, the condensation DAG has one node per component and an edge `comp[u] → comp[v]` for every original edge with different ids. A few common questions:

- **How many components?** `max(comp) + 1`.
- **How many starting points reach everything?** The number of source components, meaning components with no incoming edge from another component.
- **Longest path, counting paths, or reachability across cycles?** Run a [topological order](/notes/leetcode-patterns/topological-sort/) DP on the condensation, taking the component's own weight (its size, or the sum of its values) as the node value.

```java
static int sourceComponents(List<List<Integer>> g, int[] comp) {
    int k = Arrays.stream(comp).max().getAsInt() + 1;
    boolean[] hasIn = new boolean[k];
    for (int u = 0; u < g.size(); u++)
        for (int v : g.get(u)) if (comp[u] != comp[v]) hasIn[comp[v]] = true;
    int c = 0;
    for (boolean b : hasIn) if (!b) c++;
    return c;
}
```

```python
def source_components(g, comp):
    k = max(comp) + 1
    has_in = [False] * k
    for u in range(len(g)):
        for v in g[u]:
            if comp[u] != comp[v]:
                has_in[comp[v]] = True
    return has_in.count(False)
```

The number of sources is also the minimum number of vertices you must start from to reach the whole graph. In a DAG it is the number of in-degree-zero vertices, which is exactly Minimum Number of Vertices to Reach All Nodes.

## Complexity

Both algorithms run in `O(V + E)` time and `O(V + E)` space (Kosaraju stores the reversed graph, Tarjan needs only `O(V)` beyond the graph). Building the condensation is another `O(V + E)`.

## Edge cases and pitfalls

- **The `onStack` test in Tarjan.** Without it, a cross edge into an already-finished component lowers `low` wrongly and merges components.
- **Recursion depth.** A directed path of `10^5` vertices overflows the stack in either algorithm. Convert to an explicit stack that keeps the neighbour index per frame, or run the search in a thread with a larger stack.
- **Numbering direction.** Kosaraju labels components in topological order, and Tarjan in reverse. Check which one a downstream step expects.
- **Single vertices and self-loops.** An isolated vertex is its own component. A self-loop does not change the components, but it is a cycle of length one, so if the question is "is there a cycle" you need the self-loop test separately.
- **Duplicate edges** are harmless.
- **Forgetting disconnected parts.** Start the outer loop from every vertex, not only vertex 0.
- **Reversing the graph.** Flip every edge. Building the reverse by sorting the same adjacency list will not do.
- **A graph that is one big component.** Kosaraju's second pass labels everything in one call. Check that the code does not assume more than one component.

## Practice progression

SCC problems are rare on LeetCode, and many "SCC" problems are solved with simpler cycle tools. These build the underlying ideas.

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 207 | [Course Schedule](https://leetcode.com/problems/course-schedule/) | Medium | A cycle means a component with more than one vertex. Detect it with colouring or Kahn. |
| Fundamentals | 802 | [Find Eventual Safe States](https://leetcode.com/problems/find-eventual-safe-states/) | Medium | Safe vertices are the ones that cannot reach any cycle: reverse the graph and peel sinks. |
| Intermediate | 1557 | [Minimum Number of Vertices to Reach All Nodes](https://leetcode.com/problems/minimum-number-of-vertices-to-reach-all-nodes/) | Medium | The DAG special case of source components: in-degree zero. |
| Intermediate | 2360 | [Longest Cycle in a Graph](https://leetcode.com/problems/longest-cycle-in-a-graph/) | Hard | Each vertex has at most one outgoing edge, so walk with visit stamps and measure each cycle. |
| Advanced | 2127 | [Maximum Employees to Be Invited to a Meeting](https://leetcode.com/problems/maximum-employees-to-be-invited-to-a-meeting/) | Hard | A functional graph: the best is a long cycle, or all two-cycles each extended by their longest incoming chains. |

## Key takeaways

- An SCC is a maximal group of vertices that can all reach each other. Collapsing them gives a DAG.
- Kosaraju is two DFS passes (finishing order, then reversed graph). Tarjan is one pass with discovery indices, low-link values and a stack.
- In Tarjan, only edges to vertices still on the stack count. A vertex with `low == idx` is a component root.
- Use the condensation for DAG algorithms and for "how many starting points" questions.
- Prefer a simpler cycle test when you only need to know whether a cycle exists.
