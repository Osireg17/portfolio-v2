---
title: Heap and Top K
description: "Repeated extreme values, the kth largest element, top K by frequency, merging sorted lists and a running median with heaps, with an interactive trace, Java and Python."
sidebar:
  order: 9
---

A heap gives you the smallest (or largest) item in `O(1)` and lets you remove it in `O(log n)`. It does not keep everything sorted. It keeps only enough order to find the extreme quickly. For top K, keep a heap of size K so you never sort the whole input.

:::note[Correctness invariant]
For the kth largest, keep a min-heap holding the `min(k, processed)` largest values seen so far. When its size exceeds `k`, discard its minimum, which can never be among the `k` largest of the values seen. The root is then the kth largest. The same shape holds for other uses: the heap contains the candidates still in play, and its root is the one to act on next.
:::

## When to recognise it

- Repeatedly needing the current minimum or maximum while the data changes.
- The kth largest or smallest element, or the top K by frequency, score or distance.
- A stream of values where you cannot hold or sort everything.
- Merging several sorted sequences, or scheduling the next-earliest event.
- A running median or other order statistic over a growing set (two heaps).
- Greedy algorithms that always take the best available item: Dijkstra, Prim, Huffman coding, task scheduling.

## When to use something else

- **You need all the elements in order.** Sort once, which is simpler and as fast. See [Heap or Sort?](/notes/leetcode-patterns/heap-vs-sorting/).
- **The data is static and you want one kth value.** Quickselect finds it in expected `O(n)`, and sorting is `O(n log n)` but trivial to write.
- **The ranks are small integers or frequencies.** A counting array or bucket sort gives `O(n)` (Top K Frequent Elements by buckets).
- **You need to delete or update an arbitrary item,** or find the median in a sliding window. A plain heap cannot remove from the middle. Use lazy deletion, an indexed heap, or a balanced tree.
- **You need the min and the max together.** A min-max structure, a sorted container or two heaps with lazy deletion.

## How to derive it

1. **Name the thing you repeatedly extract.** "The smallest sum so far", "the cheapest edge", "the least frequent among my best `k`".
2. **Choose the heap direction.** To keep the `k` **largest**, use a **min-heap**, so the smallest of the kept values is on top and is the one to evict. To keep the `k` smallest, use a max-heap. This reversal confuses most people the first time.
3. **Choose what goes in the heap** and what orders it. A pair `(priority, payload)`, an index with a value, or a counted entry.
4. **Push each new item, and pop when the heap exceeds `k`.**
5. **Read the answer from the root** (kth value) or by draining the heap (the top `k` items).
6. **Check ties.** If priorities can be equal, make sure the comparator never compares the payload objects themselves.

## Worked example

`[3, 1, 5, 2]`, `k = 2`. The heap ends holding `{3, 5}` and the root is 3, the 2nd largest.

| Next value | Heap after offer | Size over k? | Heap after trim |
|------------|------------------|--------------|-----------------|
| 3 | {3} | no | {3} |
| 1 | {1, 3} | no | {1, 3} |
| 5 | {1, 3, 5} | yes, drop 1 | {3, 5} |
| 2 | {2, 3, 5} | yes, drop 2 | {3, 5} |

## Interactive visualisation

Watch a min-heap of size k keep the k largest values. Each new value goes in, and when the heap is too big its smallest value, the root, is removed. The root left at the end is the kth largest. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/heap-and-top-k/walkthrough.html" title="heap and top k walkthrough" loading="lazy" allowfullscreen style="height:860px"></iframe>

The code below assumes `import java.util.*;` in Java and `import heapq` (plus `from collections import Counter` where used) in Python. Python's `heapq` is a **min-heap** on a list. To simulate a max-heap, push negated values.

## Kth largest element

```java
static int kthLargest(int[] a, int k) {
    if (k < 1 || k > a.length) throw new IllegalArgumentException();
    PriorityQueue<Integer> q = new PriorityQueue<>();     // min-heap
    for (int x : a) {
        q.offer(x);
        if (q.size() > k) q.poll();                       // drop the smallest of the k + 1
    }
    return q.element();                                   // root of the k largest
}
```

```python
def kth_largest(a, k):
    h = []                                                # min-heap
    for x in a:
        heapq.heappush(h, x)
        if len(h) > k:
            heapq.heappop(h)                              # drop the smallest of the k + 1
    return h[0]                                           # root of the k largest
```

`O(n log k)` time and `O(k)` space. In Python, `heapq.nlargest(k, a)` does the same and returns the `k` values in descending order.

## Top K frequent elements

Count with a map, then keep the `k` entries with the highest counts in a min-heap ordered by count.

```java
static List<Integer> topKFrequent(int[] nums, int k) {
    Map<Integer, Integer> cnt = new HashMap<>();
    for (int x : nums) cnt.merge(x, 1, Integer::sum);
    PriorityQueue<Map.Entry<Integer, Integer>> q =
        new PriorityQueue<>(Comparator.comparingInt(Map.Entry::getValue));   // least frequent on top
    for (Map.Entry<Integer, Integer> e : cnt.entrySet()) {
        q.offer(e);
        if (q.size() > k) q.poll();
    }
    List<Integer> out = new ArrayList<>();
    for (Map.Entry<Integer, Integer> e : q) out.add(e.getKey());              // order is not sorted
    return out;
}
```

```python
def top_k_frequent(nums, k):
    cnt = Counter(nums)
    h = []                                                # (count, value): least frequent on top
    for v, c in cnt.items():
        heapq.heappush(h, (c, v))
        if len(h) > k:
            heapq.heappop(h)
    return [v for c, v in h]                              # order is not sorted
```

`O(n + u log k)` for `u` distinct values. When counts are bounded by `n`, bucket by count to reach `O(n)`.

## Merge k sorted lists

The heap holds the current front of each list. Pop the smallest, then push its successor from the same list.

```java
static List<Integer> mergeK(int[][] lists) {
    PriorityQueue<int[]> q = new PriorityQueue<>((x, y) -> Integer.compare(x[0], y[0]));   // {value, list, index}
    for (int i = 0; i < lists.length; i++)
        if (lists[i].length > 0) q.offer(new int[]{lists[i][0], i, 0});
    List<Integer> out = new ArrayList<>();
    while (!q.isEmpty()) {
        int[] top = q.poll();
        out.add(top[0]);
        int i = top[1], j = top[2] + 1;
        if (j < lists[i].length) q.offer(new int[]{lists[i][j], i, j});   // the next in the same list
    }
    return out;
}
```

```python
def merge_k(lists):
    h = [(l[0], i, 0) for i, l in enumerate(lists) if l]  # (value, list, index)
    heapq.heapify(h)
    out = []
    while h:
        v, i, j = heapq.heappop(h)
        out.append(v)
        if j + 1 < len(lists[i]):
            heapq.heappush(h, (lists[i][j + 1], i, j + 1))   # the next in the same list
    return out
```

`O(N log k)` for `N` total elements across `k` lists, and `O(k)` heap space. The list index in the tuple stops Python from comparing the later fields when two values tie. For linked lists (Merge k Sorted Lists, 23), push `(value, list index, node)` the same way, because nodes themselves cannot be compared.

## Running median with two heaps

Keep the lower half in a max-heap and the upper half in a min-heap, sized so the lower half has the same count or one more. The median is the top of the lower heap, or the average of both tops.

```java
static class MedianFinder {
    private final PriorityQueue<Integer> lo = new PriorityQueue<>(Comparator.reverseOrder());   // max-heap
    private final PriorityQueue<Integer> hi = new PriorityQueue<>();                            // min-heap

    void add(int x) {
        lo.offer(x);
        hi.offer(lo.poll());                              // pass the largest of the lower half up
        if (hi.size() > lo.size()) lo.offer(hi.poll());   // keep lo the same size or one larger
    }

    double median() {
        return lo.size() > hi.size() ? lo.peek() : (lo.peek() + (double) hi.peek()) / 2;
    }
}
```

```python
class MedianFinder:
    def __init__(self):
        self.lo = []                                      # max-heap, stored negated
        self.hi = []                                      # min-heap

    def add(self, x):
        heapq.heappush(self.lo, -x)
        heapq.heappush(self.hi, -heapq.heappop(self.lo))  # pass the largest of the lower half up
        if len(self.hi) > len(self.lo):
            heapq.heappush(self.lo, -heapq.heappop(self.hi))   # keep lo the same size or one larger

    def median(self):
        if len(self.lo) > len(self.hi):
            return -self.lo[0]
        return (-self.lo[0] + self.hi[0]) / 2
```

`add` is `O(log n)` and `median` is `O(1)`. Pushing through the other heap first guarantees that every value in `lo` is at most every value in `hi`, which is the invariant that makes the tops the middle elements.

## K closest points

Keep the `k` smallest distances with a **max**-heap, so the farthest kept point is on top and is evicted first. Compare squared distances to avoid square roots.

```java
static int[][] kClosest(int[][] points, int k) {
    PriorityQueue<int[]> q = new PriorityQueue<>((p, r) ->
        Long.compare((long) r[0] * r[0] + (long) r[1] * r[1],
                     (long) p[0] * p[0] + (long) p[1] * p[1]));   // farthest on top
    for (int[] p : points) {
        q.offer(p);
        if (q.size() > k) q.poll();
    }
    return q.toArray(new int[0][]);
}
```

```python
def k_closest(points, k):
    h = []                                                # max-heap by distance, stored negated
    for x, y in points:
        heapq.heappush(h, (-(x * x + y * y), x, y))
        if len(h) > k:
            heapq.heappop(h)                              # evict the farthest
    return [[x, y] for _, x, y in h]
```

## Heap internals in one paragraph

A binary heap is a complete binary tree stored in an array. The children of index `i` are at `2i + 1` and `2i + 2`, and the parent is at `(i - 1) / 2`. Push appends at the end and sifts up. Pop moves the last element to the root and sifts down. Both take `O(log n)`, and building a heap from `n` items takes `O(n)` (`heapq.heapify`, or the `PriorityQueue(Collection)` constructor). Peeking at the root is `O(1)`. There is no fast way to find or remove an arbitrary element.

## Complexity

| Task | Time | Space |
|------|------|-------|
| Kth largest with a size-`k` heap | `O(n log k)` | `O(k)` |
| Top K frequent | `O(n + u log k)` | `O(u)` |
| Merge `k` sorted lists, `N` items | `O(N log k)` | `O(k)` |
| Running median, per insert | `O(log n)` | `O(n)` |
| Build a heap from `n` items | `O(n)` | `O(n)` |

Quickselect reaches expected `O(n)` for a single kth value on mutable, offline input, but it needs random access to all the data and its worst case is `O(n²)` without a random pivot.

## Edge cases and pitfalls

- **Heap direction.** Top `k` largest uses a min-heap, top `k` smallest uses a max-heap. Choosing the wrong one gives the right size and the wrong values.
- **Python is min-only.** Negate numbers for a max-heap. For objects, push `(priority, tie-breaker, payload)`, because Python compares the next tuple field on a tie and may fail on objects.
- **Java comparators.** `(a, b) -> a - b` overflows for large values. Use `Integer.compare`, `Comparator.comparingInt` or `Long.compare`.
- **A heap is not sorted.** Iterating a `PriorityQueue` or reading a `heapq` list does not give sorted order. Pop repeatedly to get it.
- **`k` out of range,** `k = 1`, `k = n`, and duplicates, which count as separate ranks.
- **Stale entries.** Heaps cannot update a key. Push a new entry and skip the old one when it surfaces (lazy deletion), as in Dijkstra.
- **Streams.** If the stream is unbounded, a heap of size `k` is the intended answer, because it uses `O(k)` memory.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 703 | [Kth Largest Element in a Stream](https://leetcode.com/problems/kth-largest-element-in-a-stream/) | Easy | The size-`k` min-heap as a class. |
| Fundamentals | 1046 | [Last Stone Weight](https://leetcode.com/problems/last-stone-weight/) | Easy | A max-heap, repeatedly taking the two largest. |
| Fundamentals | 215 | [Kth Largest Element in an Array](https://leetcode.com/problems/kth-largest-element-in-an-array/) | Medium | The pattern in its pure form (compare with quickselect). |
| Intermediate | 347 | [Top K Frequent Elements](https://leetcode.com/problems/top-k-frequent-elements/) | Medium | Count, then a heap keyed by count. |
| Intermediate | 973 | [K Closest Points to Origin](https://leetcode.com/problems/k-closest-points-to-origin/) | Medium | A max-heap and squared distances. |
| Intermediate | 692 | [Top K Frequent Words](https://leetcode.com/problems/top-k-frequent-words/) | Medium | Tie-breaking by word in the comparator. |
| Intermediate | 621 | [Task Scheduler](https://leetcode.com/problems/task-scheduler/) | Medium | A max-heap of counts with a cooldown queue. |
| Intermediate | 355 | [Design Twitter](https://leetcode.com/problems/design-twitter/) | Medium | Merging recent items from several lists. |
| Advanced | 23 | [Merge k Sorted Lists](https://leetcode.com/problems/merge-k-sorted-lists/) | Hard | A heap of list heads. |
| Advanced | 295 | [Find Median from Data Stream](https://leetcode.com/problems/find-median-from-data-stream/) | Hard | Two heaps balanced by size. |
| Advanced | 502 | [IPO](https://leetcode.com/problems/ipo/) | Hard | Two heaps: affordable projects, then the best profit. |
| Advanced | 378 | [Kth Smallest Element in a Sorted Matrix](https://leetcode.com/problems/kth-smallest-element-in-a-sorted-matrix/) | Medium | A heap over row fronts (or binary search on the value). |
| Advanced | 407 | [Trapping Rain Water II](https://leetcode.com/problems/trapping-rain-water-ii/) | Hard | A min-heap of boundary cells, a Dijkstra-like sweep. |

## Key takeaways

- A heap gives the extreme item cheaply and does not keep the rest sorted.
- To keep the `k` largest, use a min-heap of size `k`. The root is the kth largest.
- Two heaps (lower half and upper half) give a running median in `O(log n)` per insert.
- In Python negate values for a max-heap and add a tie-breaker. In Java use `Integer.compare`, never subtraction.
