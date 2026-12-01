---
title: LeetCode Patterns
description: The recurring problem-solving patterns behind most coding interview questions, each with an invariant, Java and Python implementations and an interactive trace.
sidebar:
  order: 0
---

One page per pattern. Use **Revision** for recognition, template and pitfalls; use **Learning** for derivation, examples and interactive traces. Each page states the invariant that makes the pattern correct, how to recognise it, a worked example, an interactive trace where one exists, Java and Python implementations, edge cases and matching LeetCode problems.

This section is separate from [Data Structures & Algorithms](/notes/dsa/), which covers the structures and algorithms the patterns are built from.

## Pages

| Pattern | Use it when |
|---------|-------------|
| [Two Pointers](/notes/leetcode-patterns/two-pointers/) | Sorted pair search, in-place compaction, merging |
| [Sliding Window](/notes/leetcode-patterns/sliding-window/) | Contiguous subarray or substring with a fixed or maintainably valid window |
| [Prefix Sums and Difference Arrays](/notes/leetcode-patterns/prefix-sums-and-difference-arrays/) | Repeated range sums, exact subarray sums, offline range updates |
| [Hashing and Frequency Maps](/notes/leetcode-patterns/hashing-and-frequency-maps/) | Membership, complements, grouping, duplicates, counts |
| [Binary Search Patterns](/notes/leetcode-patterns/binary-search-patterns/) | Sorted data, first or last occurrence, monotonic feasibility |
| [Intervals and Sweep Line](/notes/leetcode-patterns/intervals-and-sweep-line/) | Merging, overlaps, scheduling, concurrency |
| [Monotonic Stack](/notes/leetcode-patterns/monotonic-stack/) | Next greater or smaller element, spans |
| [Monotonic Deque](/notes/leetcode-patterns/monotonic-deque/) | Max or min over a fixed-length moving window |
| [Heap and Top K](/notes/leetcode-patterns/heap-and-top-k/) | Repeated extreme values, kth largest, streaming top K |
| [Fast and Slow Pointers](/notes/leetcode-patterns/fast-and-slow-pointers/) | Linked-list cycles, middle node, fixed gaps |
| [Linked List Reversal](/notes/leetcode-patterns/linked-list-reversal/) | Reverse a list or sublist in place |
| [Tree DFS and Subtree Recursion](/notes/leetcode-patterns/tree-dfs-and-subtree-recursion/) | Heights, paths, subtree aggregation, BST checks |
| [Graph BFS, DFS and Dijkstra](/notes/leetcode-patterns/graph-bfs-and-dfs/) | Graph representation, traversal, components, grids, multi-source BFS and weighted paths |
| [Topological Sort](/notes/leetcode-patterns/topological-sort/) | Directed dependencies and prerequisite ordering |
| [Union-Find (Disjoint Sets)](/notes/leetcode-patterns/union-find/) | Incremental connectivity, redundant edges, merging components |
| [Backtracking](/notes/leetcode-patterns/backtracking/) | Enumerating subsets, permutations, paths, assignments |
| [Dynamic Programming Patterns](/notes/leetcode-patterns/dynamic-programming-patterns/) | Repeated subproblems, counting, optimal values |
| [Greedy Patterns](/notes/leetcode-patterns/greedy-patterns/) | Safe local choices, reachability, scheduling |
| [Trie and Prefix Search](/notes/leetcode-patterns/trie-and-prefix-search/) | Shared prefixes, dictionary lookup, autocomplete |
| [Bit Manipulation](/notes/leetcode-patterns/bit-manipulation/) | XOR cancellation, masks, parity, binary state |

## Choose between commonly confused patterns

| If the problem asks for… | Start with… | Check before coding |
|--------------------------|-------------|---------------------|
| A contiguous valid range | [Sliding Window](/notes/leetcode-patterns/sliding-window/) | Can validity be repaired by moving one boundary? Negative sums often break this. |
| Exact subarray sum or many static range sums | [Prefix Sums](/notes/leetcode-patterns/prefix-sums-and-difference-arrays/) | Is the range sum a difference of prefixes? |
| Fewest edges in an unweighted graph | [BFS](/notes/leetcode-patterns/graph-bfs-and-dfs/) | Every edge must have equal cost. |
| Reachability or complete exploration | [DFS](/notes/leetcode-patterns/graph-bfs-and-dfs/) | Is an optimal distance actually required? |
| Minimum total cost with non-negative weights | [Dijkstra](/notes/leetcode-patterns/graph-bfs-and-dfs/#dijkstra-derive-the-weighted-shortest-path) | Any negative edge invalidates it. |
| A safe local decision | [Greedy](/notes/leetcode-patterns/greedy-patterns/) | Can you prove it with an exchange argument or invariant? |
| Best/count over repeated states | [DP](/notes/leetcode-patterns/dynamic-programming-patterns/) | Define the state and recurrence first. |
| Streaming top K or repeated extreme | [Heap](/notes/leetcode-patterns/heap-and-top-k/) | A one-time sorted output may call for sorting instead. |
| Every value in order | Sorting | Is the full order actually needed? |

Each pattern page groups practice problems into Fundamentals, Intermediate and Advanced as a learning sequence rather than official LeetCode difficulty.

## Graph algorithms reference

The Graphs material remains one pattern family with focused references: [shortest-path choices](/notes/leetcode-patterns/graph-shortest-paths/) cover 0-1 BFS, Bellman-Ford and Floyd-Warshall; [connectivity and spanning trees](/notes/leetcode-patterns/graph-connectivity-reference/) cover bipartite checks, Prim, Kruskal, Kosaraju, Tarjan, bridges and articulation points. The existing [Topological Sort](/notes/leetcode-patterns/topological-sort/) and [Union-Find](/notes/leetcode-patterns/union-find/) guides cover dependency order and incremental connectivity.
