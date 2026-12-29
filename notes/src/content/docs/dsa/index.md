---
title: Data Structures & Algorithms
description: Foundations, data structures and algorithms with Java and Python code and interactive walkthroughs, grounded in CLRS, Sedgewick and Wayne, Skiena and the Grokking books.
---

Textbook-grounded notes on data structures and algorithms. Each page explains the idea from first principles, derives the cost, and gives Java that has been compiled and checked, with a Python version in the walkthroughs (my own translation, checked against the Java results). Page numbers in the references are printed page numbers from the books.

Interview problem-solving patterns live in their own section: [LeetCode Patterns](/notes/leetcode-patterns/).

## 1. Foundations

Read these in order. Everything later cites them.

| Page | What it covers |
|------|----------------|
| [Algorithm Analysis and Asymptotic Notation](/notes/dsa/foundations/algorithm-analysis-and-asymptotic-notation/) | Counting operations, growth rates, O, Ω and Θ, best, average and worst case |
| [Amortised Analysis](/notes/dsa/foundations/amortised-analysis/) | Why a doubling array appends in O(1): aggregate, accounting and potential methods |
| [Recursion](/notes/dsa/foundations/recursion/) | Base case, the call stack, repeated work and caching |
| [Recurrence Relations](/notes/dsa/foundations/recurrence-relations/) | Writing a recurrence, recursion trees and the substitution method |
| [The Master Theorem](/notes/dsa/foundations/master-theorem/) | Solving T(n) = aT(n/b) + f(n) in three cases |
| [Loop Invariants and Correctness](/notes/dsa/foundations/loop-invariants-and-correctness/) | Initialization, maintenance and termination |
| [Mathematical Foundations](/notes/dsa/foundations/mathematical-foundations/) | Logarithms, summations, induction, counting, modular arithmetic |
| [Problem-Solving Techniques](/notes/dsa/foundations/problem-solving-techniques/) | A repeatable method from specification to tested solution |

## 2. Data structures

Each page covers the representation, the invariants, how each operation works, the cost with a derivation, the edge cases and where it shows up in interviews. Every structure has a walkthrough that runs the real operation.

### Arrays and strings

| Page | What it covers |
|------|----------------|
| [Arrays](/notes/dsa/data-structures/arrays-and-strings/arrays/) | Contiguous memory and O(1) access, the cost of shifting, row-major order and cache locality |
| [Dynamic Arrays](/notes/dsa/data-structures/arrays-and-strings/dynamic-arrays/) | Doubling, shrinking at a quarter, why append is amortised O(1) |
| [Strings](/notes/dsa/data-structures/arrays-and-strings/strings/) | Immutability, why `s = s + c` in a loop is O(n²), builders, UTF-16 code units |

### Linked lists

| Page | What it covers |
|------|----------------|
| [Singly Linked List](/notes/dsa/data-structures/linked-lists/singly-linked-list/) | Order in `next` references, the predecessor rule, insert, remove and search, why `removeLast` is O(n) |
| [Doubly Linked List](/notes/dsa/data-structures/linked-lists/doubly-linked-list/) | The `prev` link, O(1) removal of a held node, the four-write insert, the CLRS sentinel version |
| [Circular Linked List](/notes/dsa/data-structures/linked-lists/circular-linked-list/) | A ring with only a tail reference, O(1) at both ends and rotate, the Josephus problem |

### Stacks and queues

| Page | What it covers |
|------|----------------|
| [Stacks](/notes/dsa/data-structures/stacks-and-queues/stacks/) | LIFO, array and linked stacks, overflow and underflow, balanced brackets and postfix evaluation |
| [Queues](/notes/dsa/data-structures/stacks-and-queues/queues/) | FIFO, the circular buffer, the linked queue, head and size versus head and tail |
| [Deques](/notes/dsa/data-structures/stacks-and-queues/deques/) | Both ends in O(1), stepping the head backwards, sliding-window uses |

### Hashing

| Page | What it covers |
|------|----------------|
| [Hash Functions](/notes/dsa/data-structures/hashing/hash-functions/) | Direct addressing, division and multiplication methods, hashing strings, the `hashCode` and `equals` contract, universal hashing |
| [Separate Chaining](/notes/dsa/data-structures/hashing/separate-chaining/) | A linked list per bucket, the load factor, resizing, expected O(1 + α) |
| [Open Addressing](/notes/dsa/data-structures/hashing/open-addressing/) | Probing, linear probing and clusters, deletion without tombstones, double hashing |

### Trees

| Page | What it covers |
|------|----------------|
| [Binary Trees](/notes/dsa/data-structures/trees/binary-trees/) | Terminology, height, the four traversals in recursive and iterative form, the array layout of a complete tree |
| [Binary Search Trees](/notes/dsa/data-structures/trees/binary-search-trees/) | The ordering invariant, search, insert, the three delete cases, successor, why height is the whole story |
| [AVL Trees](/notes/dsa/data-structures/trees/avl-trees/) | Balance factors, the four rotation cases, the Fibonacci height bound, at most one rebalancing per insert |
| [Red-Black Trees](/notes/dsa/data-structures/trees/red-black-trees/) | The five colour rules, the 2 lg(n + 1) bound, insertion in three cases, comparison with AVL |
| [B-Trees](/notes/dsa/data-structures/trees/b-trees/) | Many keys per node, splitting full nodes on the way down, the height bound for disk-based search |

### Heaps

| Page | What it covers |
|------|----------------|
| [Binary Heaps](/notes/dsa/data-structures/heaps/binary-heaps/) | The array layout, sift up and sift down, linear-time construction, heapsort |
| [Priority Queues](/notes/dsa/data-structures/heaps/priority-queues/) | Library heaps, top k, merging sorted lists, the indexed priority queue |

### Tries

| Page | What it covers |
|------|----------------|
| [Tries](/notes/dsa/data-structures/tries/tries/) | One node per letter, insert, delete with pruning, longest prefix, the memory cost |
| [Radix Trees and Ternary Search Tries](/notes/dsa/data-structures/tries/radix-and-ternary-tries/) | Merging single-child chains, splitting edges, three links per node instead of 26 |

### Graphs

| Page | What it covers |
|------|----------------|
| [Graph Representations](/notes/dsa/data-structures/graphs/graph-representations/) | Adjacency list, adjacency matrix and edge list, what each costs and when each wins |
| [Union-Find](/notes/dsa/data-structures/graphs/union-find/) | Disjoint sets, quick-find, quick-union, weighting and path compression, the inverse Ackermann bound |

### Advanced structures

| Page | What it covers |
|------|----------------|
| [Segment Trees](/notes/dsa/data-structures/advanced/segment-trees/) | Range sum and minimum on changing data, point updates, lazy range updates |
| [Fenwick Trees](/notes/dsa/data-structures/advanced/fenwick-trees/) | Prefix sums with updates in one array, lowbit, linear-time construction |
| [Sparse Tables](/notes/dsa/data-structures/advanced/sparse-tables/) | O(1) range minimum on fixed data, overlapping blocks, idempotent operations |
| [Skip Lists](/notes/dsa/data-structures/advanced/skip-lists/) | A sorted list with express lanes, coin-flip heights, expected O(log n) |
| [Interval Trees](/notes/dsa/data-structures/advanced/interval-trees/) | Overlap queries on changing intervals, augmenting a balanced tree with the largest end |
| [LRU Cache](/notes/dsa/data-structures/advanced/lru-cache/) | A hash map plus a doubly linked list for O(1) get, put and eviction |

## 3. Algorithms

Each page explains the method, derives the cost, gives Java and Python, and has a walkthrough.

### Searching

| Page | What it covers |
|------|----------------|
| [Linear and Binary Search](/notes/dsa/algorithms/searching/linear-and-binary-search/) | The binary search invariant, lower and upper bounds, exponential search |
| [Selection](/notes/dsa/algorithms/searching/selection/) | The k-th smallest value: quickselect and median of medians |

### Sorting

| Page | What it covers |
|------|----------------|
| [Elementary Sorts](/notes/dsa/algorithms/sorting/elementary-sorts/) | Insertion, selection and shellsort, inversions and stability |
| [Merge Sort](/notes/dsa/algorithms/sorting/merge-sort/) | Top-down and bottom-up, the recurrence, counting inversions |
| [Quicksort](/notes/dsa/algorithms/sorting/quicksort/) | Lomuto, Hoare and three-way partitioning, random pivots, stack depth |
| [Linear-Time Sorts](/notes/dsa/algorithms/sorting/linear-time-sorts/) | The comparison lower bound, counting, radix and bucket sort |
| [Choosing a Sort](/notes/dsa/algorithms/sorting/choosing-a-sort/) | All the sorts side by side, what Java and Python use, custom keys |

## Still to come

| Part | Covers |
|------|--------|
| Algorithms, continued | Paradigms, graph, string, mathematical and complexity |
| Quick reference | Complexity cheat sheets and templates |
