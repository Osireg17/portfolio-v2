---
title: Binary Heaps
description: "The heap-order invariant, the array layout, sift up and sift down, why building a heap is linear, and heapsort, with Java, Python and a step-through walkthrough."
sidebar:
  order: 1
---

A **binary heap** is a binary tree stored in an array that always keeps its smallest key (or its largest) at the root. It does far less than a [binary search tree](/notes/dsa/data-structures/trees/binary-search-trees/): it cannot search or list keys in order. In return it is a flat array with no pointers, no balancing and `O(log n)` insert and remove.

:::note[The invariant]
Two rules, both true between operations. **Shape:** the tree is complete, meaning every level is full except possibly the last, which fills from the left. **Order:** in a *min-heap*, no node is smaller than its parent. So the root is the minimum, and every path from the root downwards never decreases. A *max-heap* reverses the comparison.
:::

The order rule says nothing about left versus right. Siblings can be in either order, which is why a heap is only partly sorted.

## At a glance

| Operation | Time | Notes |
|-----------|------|-------|
| Peek at the minimum | `O(1)` | It is `a[0]` |
| Push | `O(log n)` | Sift up. `O(log n)` amortised if the array has to grow |
| Pop the minimum | `O(log n)` | Sift down |
| Build from `n` items | `O(n)` | Not `O(n log n)` |
| Search for an arbitrary key | `O(n)` | The order rule gives no direction to go |
| Space | `O(n)` | One array, no pointers |

## The array layout

Because the tree is complete, numbering the nodes level by level leaves no gaps, so position replaces pointers. With indices starting at 0:

| Relation | Index |
|----------|-------|
| Parent of `i` | `(i - 1) / 2` |
| Left child of `i` | `2i + 1` |
| Right child of `i` | `2i + 2` |
| First leaf | `n / 2` |

```text
index:  0  1  2  3  4  5  6
value:  1  3  2  7  4  9  5

              1
            /   \
          3       2
         / \     / \
        7   4   9   5
```

CLRS and Sedgewick start at index 1, which makes the formulas `i / 2`, `2i` and `2i + 1`. Both are correct; mixing them is a classic bug.

A complete tree of `n` nodes has height `⌊lg n⌋`, so a heap can never become tall the way an unbalanced search tree can.

## The two repairs

Every operation breaks the order rule in at most one place and then walks it back along a single path.

- **Sift up** (*swim*): a node is smaller than its parent. Swap them, and repeat from the parent's position.
- **Sift down** (*sink*, CLRS's `MAX-HEAPIFY`): a node is larger than a child. Swap it with its **smaller** child, and repeat from there. Swapping with the larger child would put it above its smaller sibling and break the rule again.

**Push** appends the key at the end, which keeps the shape, then sifts it up.

**Pop** takes the root, moves the **last** item into the root's place, which keeps the shape, then sifts it down.

<iframe class="viz" src="/notes/viz/binary-heap/walkthrough.html" title="binary heap walkthrough" loading="lazy" allowfullscreen style="height:900px"></iframe>

## Building a heap in linear time

Pushing `n` items one at a time costs `O(n log n)`. If all the items are already in an array, there is a better way: treat the array as a complete tree and sift down every non-leaf, from the last one back to the root. When a node is processed, both of its subtrees are already heaps, which is exactly what sift down needs.

It is linear because sift down costs the node's **height**, and most nodes are near the bottom. About half are leaves and do nothing, a quarter move down at most one level, an eighth at most two. The total is bounded by `n × (1/4 + 2/8 + 3/16 + ...) = n`.

Sifting *up* every item would not have this property, because there the many bottom nodes are the ones with the longest way to travel.

## Implementation

A growable min-heap of integers. Java's version needs `import java.util.Arrays;`.

```java
final class MinHeap {
    private int[] a;
    private int n;

    MinHeap() { a = new int[8]; }

    MinHeap(int[] items) {                            // build in O(n)
        a = Arrays.copyOf(items, Math.max(items.length, 8));
        n = items.length;
        for (int i = n / 2 - 1; i >= 0; i--) siftDown(i);
    }

    int size() { return n; }

    int peek() {
        if (n == 0) throw new IllegalStateException("heap is empty");
        return a[0];
    }

    void push(int x) {
        if (n == a.length) a = Arrays.copyOf(a, 2 * n);
        a[n] = x;
        siftUp(n++);
    }

    int pop() {
        int min = peek();
        a[0] = a[--n];                                // the last item fills the hole at the root
        siftDown(0);
        return min;
    }

    private void siftUp(int i) {
        while (i > 0) {
            int p = (i - 1) / 2;
            if (a[p] <= a[i]) break;
            swap(i, p);
            i = p;
        }
    }

    private void siftDown(int i) {
        while (2 * i + 1 < n) {                       // while i has a left child
            int c = 2 * i + 1;
            if (c + 1 < n && a[c + 1] < a[c]) c++;    // pick the smaller child
            if (a[i] <= a[c]) break;
            swap(i, c);
            i = c;
        }
    }

    private void swap(int i, int j) { int t = a[i]; a[i] = a[j]; a[j] = t; }
}
```

```python
class MinHeap:
    def __init__(self, items=()):
        self.a = list(items)                          # build in O(n)
        for i in range(len(self.a) // 2 - 1, -1, -1):
            self._sift_down(i)

    def __len__(self):
        return len(self.a)

    def peek(self):
        if not self.a:
            raise IndexError("heap is empty")
        return self.a[0]

    def push(self, x):
        self.a.append(x)
        self._sift_up(len(self.a) - 1)

    def pop(self):
        smallest = self.peek()
        last = self.a.pop()                           # the last item fills the hole at the root
        if self.a:
            self.a[0] = last
            self._sift_down(0)
        return smallest

    def _sift_up(self, i):
        a = self.a
        while i > 0:
            p = (i - 1) // 2
            if a[p] <= a[i]:
                break
            a[i], a[p] = a[p], a[i]
            i = p

    def _sift_down(self, i):
        a, n = self.a, len(self.a)
        while 2 * i + 1 < n:                          # while i has a left child
            c = 2 * i + 1
            if c + 1 < n and a[c + 1] < a[c]:         # pick the smaller child
                c += 1
            if a[i] <= a[c]:
                break
            a[i], a[c] = a[c], a[i]
            i = c
```

In real code use `java.util.PriorityQueue` or Python's `heapq`. See [Priority Queues](/notes/dsa/data-structures/heaps/priority-queues/).

## Heapsort

Build a **max**-heap in the array, then repeatedly swap the maximum to the end and shrink the heap by one. The sorted part grows from the right, so no second array is needed.

```java
static void heapSort(int[] a) {
    int n = a.length;
    for (int i = n / 2 - 1; i >= 0; i--) sink(a, i, n);   // build a max-heap
    while (n > 1) {
        int t = a[0]; a[0] = a[--n]; a[n] = t;            // largest goes to its final place
        sink(a, 0, n);
    }
}

static void sink(int[] a, int i, int n) {
    while (2 * i + 1 < n) {
        int c = 2 * i + 1;
        if (c + 1 < n && a[c + 1] > a[c]) c++;            // larger child: this is a max-heap
        if (a[i] >= a[c]) break;
        int t = a[i]; a[i] = a[c]; a[c] = t;
        i = c;
    }
}
```

```python
def heap_sort(a):
    def sink(i, n):
        while 2 * i + 1 < n:
            c = 2 * i + 1
            if c + 1 < n and a[c + 1] > a[c]:             # larger child: this is a max-heap
                c += 1
            if a[i] >= a[c]:
                break
            a[i], a[c] = a[c], a[i]
            i = c

    n = len(a)
    for i in range(n // 2 - 1, -1, -1):                   # build a max-heap
        sink(i, n)
    for end in range(n - 1, 0, -1):
        a[0], a[end] = a[end], a[0]                       # largest goes to its final place
        sink(0, end)
```

Heapsort is `O(n log n)` in the worst case and uses `O(1)` extra space, which neither mergesort nor quicksort manages both of. It is still usually slower than quicksort in practice, because jumping between `i` and `2i` makes poor use of the CPU cache, and it is not stable.

## Edge cases and pitfalls

- **Pop or peek on an empty heap.** Check the size first. In the pop code, note the one-item case: after removing the last item there is nothing to put at the root.
- **Choosing the child.** Sift down must pick the smaller child in a min-heap, and must check that the right child exists before reading it.
- **The array is not sorted.** Printing or iterating a heap gives heap order. To get sorted order, pop repeatedly.
- **Changing a key in place.** Editing an item that is already in the heap silently breaks the order rule. It needs a sift up or down, and a way to find the item: see the [indexed priority queue](/notes/dsa/data-structures/heaps/priority-queues/#changing-a-priority-the-indexed-priority-queue).
- **Duplicates** are fine. Using `<=` in both sifts stops equal keys from being swapped needlessly.

## Heap or something else

| Need | Best choice |
|------|-------------|
| Repeatedly take the smallest while new items arrive | Heap |
| Only ever the smallest of a fixed set, once | One linear scan |
| All items in order, once | Sort |
| Search, predecessor, successor, range queries | A balanced search tree such as an [AVL](/notes/dsa/data-structures/trees/avl-trees/) or [red-black tree](/notes/dsa/data-structures/trees/red-black-trees/) |
| First in, first out | [Queue](/notes/dsa/data-structures/stacks-and-queues/queues/) |

## In interviews

| # | Problem | What it tests |
|---|---------|---------------|
| 703 | Kth Largest Element in a Stream | A min-heap capped at `k` items |
| 1046 | Last Stone Weight | A max-heap, straightforwardly |
| 215 | Kth Largest Element in an Array | Heap versus quickselect |
| 912 | Sort an Array | Writing heapsort by hand |
| 295 | Find Median from Data Stream | Two heaps facing each other |

The technique behind most of these is on the [Heap and Top K](/notes/leetcode-patterns/heap-and-top-k/) pattern page, and [Heap vs Sorting](/notes/leetcode-patterns/heap-vs-sorting/) covers when not to bother.

## Key takeaways

- A heap is a complete binary tree in an array where no child beats its parent. Only the root's position is guaranteed.
- Push sifts up, pop moves the last item to the root and sifts it down. Both follow one path, so `O(log n)`.
- Building from an existing array by sifting down from the middle is `O(n)`.
- Heapsort sorts in place in `O(n log n)` worst case, but is not stable and is cache-unfriendly.

## References

- CLRS, *Introduction to Algorithms*, 4th ed.: heaps and the array layout, pp. 161–164; maintaining the heap property, pp. 164–166; building a heap and the linear bound, pp. 167–170; heapsort, pp. 170–172.
- Sedgewick and Wayne, *Algorithms*, 4th ed.: heap definitions, p. 313; swim and sink, pp. 315–316; cost, p. 319; heapsort, p. 323.
- Skiena, *The Algorithm Design Manual*: heaps and implicit trees, pp. 116–118; faster heap construction, p. 122.
- Bhargava, *Grokking Data Structures*, ch. 10, p. 166.
